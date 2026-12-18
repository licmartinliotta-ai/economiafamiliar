// Cotización diaria del dólar MEP (D4). Fuente por defecto: DolarApi (dólar bolsa, venta).
// Se programa con pg_cron una vez por día hábil a las 18:00 (Buenos Aires).
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (req.headers.get("authorization") !== `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`) {
    return new Response("no", { status: 401 });
  }
  const r = await fetch("https://dolarapi.com/v1/dolares/bolsa");
  if (!r.ok) return new Response(`fuente: ${r.status}`, { status: 502 });
  const d = await r.json();
  const fecha = new Date(d.fechaActualizacion ?? Date.now()).toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  const { error } = await db
    .from("cotizaciones")
    .upsert({ fecha, moneda: "USD", tipo: "MEP", valor: d.venta, fuente: "dolarapi.com · bolsa" }, { onConflict: "fecha,moneda,tipo" });
  if (error) return new Response(error.message, { status: 500 });
  return new Response(JSON.stringify({ fecha, valor: d.venta }));
});
