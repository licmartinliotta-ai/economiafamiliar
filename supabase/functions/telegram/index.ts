// Bot privado de Telegram (D13). Webhook: POST con el header X-Telegram-Bot-Api-Secret-Token.
// Secreto: TELEGRAM_BOT_TOKEN. SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los da la plataforma.
// El secreto del webhook se deriva del token, así no hay que cargar otro valor.
// GET ?configurar=1 registra el webhook en Telegram (idempotente: siempre apunta acá mismo).
import { createClient } from "npm:@supabase/supabase-js@2";
import sodium from "npm:libsodium-wrappers-sumo@0.7.15";
import { interpretarGasto, type Interpretado } from "./interpretar.ts";

const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const SECRETO = Array.from(
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`webhook:${TOKEN}`))),
  (b) => b.toString(16).padStart(2, "0"),
).join("");
const URL_FUNCION = `${Deno.env.get("SUPABASE_URL")}/functions/v1/telegram`;
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Perfil = { id: string; nombre: string; hogar_id: string; clave_publica: string | null };
type Boton = { text: string; callback_data: string };

async function telegram(metodo: string, cuerpo: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  return r.json();
}
const enviar = (chat: number, texto: string, botones?: Boton[][]) =>
  telegram("sendMessage", {
    chat_id: chat,
    text: texto,
    parse_mode: "HTML",
    ...(botones ? { reply_markup: { inline_keyboard: botones } } : {}),
  });

const pesos = (n: number, moneda = "ARS") =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: moneda, maximumFractionDigits: moneda === "ARS" ? 0 : 2 }).format(n);
const esc = (t: string) => t.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
const hoyAR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

async function cifrarPara(clavePublicaBytea: string, datos: unknown) {
  await sodium.ready;
  const clave = sodium.from_hex(clavePublicaBytea.replace(/^\\x/, ""));
  return "\\x" + sodium.to_hex(sodium.crypto_box_seal(sodium.from_string(JSON.stringify(datos)), clave));
}

async function perfilPorChat(chat: number): Promise<Perfil | null> {
  const { data } = await db.from("perfiles").select("id, nombre, hogar_id, clave_publica").eq("telegram_chat_id", chat).maybeSingle();
  return data;
}

async function vincular(chat: number, codigo: string) {
  const { data: v } = await db
    .from("vinculos_telegram")
    .select("perfil_id, vence_en, usado_en")
    .eq("codigo", codigo)
    .maybeSingle();
  if (!v || v.usado_en || new Date(v.vence_en) < new Date()) {
    return enviar(chat, "El enlace no es válido o venció. Generá uno nuevo desde Ajustes en la web.");
  }
  await db.from("perfiles").update({ telegram_chat_id: chat }).eq("id", v.perfil_id);
  await db.from("vinculos_telegram").update({ usado_en: new Date().toISOString() }).eq("codigo", codigo);
  const { data: p } = await db.from("perfiles").select("nombre").eq("id", v.perfil_id).single();
  return enviar(
    chat,
    `Listo, ${esc(p?.nombre ?? "")}. Ya podés cargar gastos escribiendo, por ejemplo:\n<code>45000 nafta ypf visa</code>\n\nComandos: /mes · /yo · /ayuda`,
  );
}

async function contexto(p: Perfil) {
  const [cat, med] = await Promise.all([
    db.from("categorias").select("id, nombre, alias, es_vida_diaria").eq("hogar_id", p.hogar_id).eq("activa", true),
    db
      .from("medios_pago")
      .select("id, alias, emisor, red, compartido, titular_id")
      .eq("hogar_id", p.hogar_id)
      .eq("activo", true)
      .or(`compartido.eq.true,titular_id.eq.${p.id},titular_id.is.null`),
  ]);
  return { categorias: cat.data ?? [], medios: med.data ?? [] };
}

/** Un gasto del bot nace individual y privado; su dueño decide con un botón si es del hogar. */
async function cargarGasto(chat: number, p: Perfil, texto: string) {
  if (!p.clave_publica) return enviar(chat, "Primero creá tus claves de cifrado en la web (Puesta en marcha).");
  const { categorias, medios } = await contexto(p);
  const g: Interpretado | null = interpretarGasto(texto, categorias, medios);
  if (!g) {
    return enviar(chat, "No encontré un importe. Probá con algo como <code>45000 nafta ypf visa</code> o <code>9,99 usd netflix</code>.");
  }
  const cat = categorias.find((c) => c.id === g.categoria_id);
  const detalle = { comercio: g.comercio, motivo: g.motivo, categoria_id: g.categoria_id };
  const { data: gasto, error } = await db
    .from("gastos")
    .insert({
      hogar_id: p.hogar_id,
      fecha: hoyAR(),
      importe_total: g.importe,
      moneda: g.moneda,
      medio_pago_id: g.medio_pago_id,
      pagado_por: p.id,
      ambito: "individual",
      corresponde_a: p.id,
      frecuencia: "spot",
      fuente_fondos: "ingreso_corriente",
      reintegrable: false,
      estado: "borrador",
      origen: "telegram",
      detalle_cif: await cifrarPara(p.clave_publica, detalle),
      es_vida_diaria: !!cat?.es_vida_diaria,
      creado_por: p.id,
    })
    .select("id")
    .single();
  if (error) return enviar(chat, `No pude registrarlo: ${esc(error.message)}`);
  await db.from("pendientes_telegram").insert({ gasto_id: gasto.id, perfil_id: p.id, datos: { ...detalle, ...g } });

  const medio = medios.find((m) => m.id === g.medio_pago_id);
  const lineas = [
    "Registro esto:",
    `📅 Hoy · <b>${pesos(g.importe, g.moneda)}</b>`,
    g.comercio ? `🏪 ${esc(g.comercio)}` : null,
    cat ? `🏷️ ${esc(cat.nombre)} <i>(sugerida)</i>` : "🏷️ Sin categoría",
    medio ? `💳 ${esc(medio.alias)}` : null,
    "",
    "¿A quién corresponde?",
  ].filter((l) => l !== null);
  return enviar(chat, lineas.join("\n"), [
    [
      { text: "Hogar", callback_data: `hogar:${gasto.id}` },
      { text: "Mío", callback_data: `mio:${gasto.id}` },
      { text: "Descartar", callback_data: `descartar:${gasto.id}` },
    ],
  ]);
}

async function resolver(chat: number, p: Perfil, accion: string, gastoId: string, mensajeId: number) {
  const { data: pend } = await db
    .from("pendientes_telegram")
    .select("datos, perfil_id")
    .eq("gasto_id", gastoId)
    .maybeSingle();
  if (!pend || pend.perfil_id !== p.id) {
    return telegram("editMessageReplyMarkup", { chat_id: chat, message_id: mensajeId, reply_markup: { inline_keyboard: [] } });
  }
  const d = pend.datos as Interpretado & { comercio?: string; motivo?: string };
  let texto = "";
  if (accion === "mio") {
    await db.from("gastos").update({ estado: "confirmado" }).eq("id", gastoId);
    texto = "✅ Confirmado como gasto personal. El detalle solo lo ves vos.";
  } else if (accion === "hogar") {
    let comercio_id: string | null = null;
    if (d.comercio) {
      const { data: c } = await db
        .from("comercios")
        .select("id")
        .eq("hogar_id", p.hogar_id)
        .ilike("marca", d.comercio)
        .maybeSingle();
      comercio_id =
        c?.id ??
        (await db.from("comercios").insert({ hogar_id: p.hogar_id, marca: d.comercio }).select("id").single()).data?.id ??
        null;
    }
    const { error } = await db
      .from("gastos")
      .update({
        ambito: "familiar",
        corresponde_a: null,
        detalle_cif: null,
        comercio_id,
        motivo: d.motivo || null,
        categoria_id: d.categoria_id,
        estado: "confirmado",
      })
      .eq("id", gastoId);
    texto = error ? `No pude pasarlo al hogar: ${esc(error.message)}` : "✅ Confirmado como gasto familiar.";
  } else {
    await db
      .from("gastos")
      .update({ anulado_en: new Date().toISOString(), anulado_por: p.id, motivo_anulacion: "Descartado en Telegram" })
      .eq("id", gastoId);
    texto = "Descartado.";
  }
  await db.from("pendientes_telegram").delete().eq("gasto_id", gastoId);
  await telegram("editMessageReplyMarkup", { chat_id: chat, message_id: mensajeId, reply_markup: { inline_keyboard: [] } });
  return enviar(chat, texto);
}

async function resumenMes(chat: number, p: Perfil, soloYo: boolean) {
  const hoy = hoyAR();
  const desde = `${hoy.slice(0, 7)}-01`;
  const { data } = await db
    .from("gastos")
    .select("importe_ars, ambito, corresponde_a, es_vida_diaria")
    .eq("hogar_id", p.hogar_id)
    .eq("estado", "confirmado")
    .is("anulado_en", null)
    .gte("fecha", desde)
    .lte("fecha", hoy);
  const g = data ?? [];
  const suma = (f: (x: (typeof g)[number]) => boolean) => g.filter(f).reduce((a, x) => a + Number(x.importe_ars ?? 0), 0);
  const propio = suma((x) => x.ambito === "individual" && x.corresponde_a === p.id);
  if (soloYo) {
    return enviar(chat, `<b>Lo tuyo este mes</b>\nGasto personal: ${pesos(propio)}\n\nEl detalle está en la web, en tu dispositivo.`);
  }
  const familiar = suma((x) => x.ambito === "familiar");
  const cotidiano = suma((x) => x.ambito === "familiar" && x.es_vida_diaria);
  return enviar(
    chat,
    [
      "<b>El mes hasta hoy</b>",
      `Gastos del hogar: ${pesos(familiar)}`,
      `· de vida diaria: ${pesos(cotidiano)}`,
      `Tu gasto personal: ${pesos(propio)}`,
      "",
      "El resumen completo, con lo común primero, está en Inicio.",
    ].join("\n"),
  );
}

const AYUDA = [
  "<b>Cómo cargar</b>",
  "<code>45000 nafta ypf visa</code>",
  "<code>9,99 usd netflix</code>",
  "<code>23.800 farmacity mp</code>",
  "",
  "Cada gasto nace privado: elegís si es del hogar o tuyo.",
  "",
  "<b>Consultas</b>",
  "/mes · gastos del mes",
  "/yo · lo tuyo",
].join("\n");

Deno.serve(async (req) => {
  if (req.method === "GET" && new URL(req.url).searchParams.has("configurar")) {
    const r = await telegram("setWebhook", {
      url: URL_FUNCION,
      secret_token: SECRETO,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: true,
    });
    await telegram("setMyCommands", {
      commands: [
        { command: "mes", description: "Gastos del mes" },
        { command: "yo", description: "Lo tuyo este mes" },
        { command: "ayuda", description: "Cómo cargar gastos" },
      ],
    });
    return new Response(r.ok ? "Webhook configurado." : `Error: ${r.description}`);
  }
  if (req.method !== "POST" || req.headers.get("x-telegram-bot-api-secret-token") !== SECRETO) {
    return new Response("no", { status: 401 });
  }
  const u = await req.json();
  try {
    if (u.callback_query) {
      const q = u.callback_query;
      const chat = q.message?.chat?.id;
      await telegram("answerCallbackQuery", { callback_query_id: q.id });
      if (q.message?.chat?.type !== "private") return new Response("ok");
      const p = await perfilPorChat(chat);
      const [accion, id] = String(q.data ?? "").split(":");
      if (p && id) await resolver(chat, p, accion, id, q.message.message_id);
      return new Response("ok");
    }
    const m = u.message;
    if (!m || m.chat?.type !== "private") return new Response("ok");
    const chat: number = m.chat.id;
    const texto: string = (m.text ?? m.caption ?? "").trim();

    if (texto.startsWith("/start")) {
      const codigo = texto.split(/\s+/)[1];
      if (codigo) await vincular(chat, codigo);
      else await enviar(chat, "Para usar el bot, vinculalo desde Ajustes en la web.");
      return new Response("ok");
    }
    const p = await perfilPorChat(chat);
    if (!p) {
      await enviar(chat, "Este chat no está vinculado. Hacelo desde Ajustes en la web.");
      return new Response("ok");
    }
    if (texto === "/mes") await resumenMes(chat, p, false);
    else if (texto === "/yo") await resumenMes(chat, p, true);
    else if (texto === "/ayuda" || texto === "/help") await enviar(chat, AYUDA);
    else if (texto) await cargarGasto(chat, p, texto);
    else await enviar(chat, "Por ahora necesito el importe en texto (podés ponerlo como pie de la foto).");
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
});
