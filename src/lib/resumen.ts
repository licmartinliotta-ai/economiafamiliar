import type { SupabaseClient } from "@supabase/supabase-js";
import type { Miembro } from "./contexto";

/**
 * "Primero lo común" (D24, regla 7): ingresos − fijos − cuotas − ahorro común objetivo
 * − reservas de proyectos − cotidiano estimado = disponible para lo personal, repartido por
 * persona según su participación en los ingresos del período (D28).
 *
 * Mientras no exista la función `disponible_del_mes()` en la base, se calcula acá con lo que la
 * persona que mira puede leer: lo familiar completo y los montos agregados de lo individual.
 */
export type Resumen = {
  mes: string;
  mep: number | null;
  ingresos: { total: number; porPersona: { id: string; nombre: string; importe: number; estimado: boolean }[]; usdSinCotizar: number };
  bloques: { nombre: string; importe: number; color: string }[];
  disponible: number;
  porPersona: { id: string; nombre: string; delMes: number; credito: number; usado: number }[];
  cubierto: boolean;
};

const primerDia = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const FACTOR: Record<string, number> = { mensual: 1, bimestral: 1 / 2, trimestral: 1 / 3, semestral: 1 / 6, anual: 1 / 12 };

export async function resumenDelMes(supabase: SupabaseClient, hogarId: string, miembros: Miembro[]): Promise<Resumen> {
  const desde = primerDia();
  const hasta = new Date(desde.getFullYear(), desde.getMonth() + 1, 1);
  const hace3 = new Date(desde.getFullYear(), desde.getMonth() - 3, 1);

  const [cot, ing, ingFijos, fijos, cuotas, reglas, cotidiano, proyectos, totales, credito] = await Promise.all([
    supabase.from("cotizaciones").select("valor").eq("moneda", "USD").eq("tipo", "MEP").order("fecha", { ascending: false }).limit(1),
    supabase
      .from("ingresos")
      .select("persona_id, importe_real, importe_estimado, moneda, tipo, estado")
      .is("anulado_en", null)
      .gte("fecha", iso(desde))
      .lt("fecha", iso(hasta)),
    supabase.from("ingresos_fijos").select("persona_id, importe_estimado, moneda").eq("activo", true),
    supabase.from("gastos_fijos").select("ambito, importe_estimado, moneda, periodicidad, prorrateado").eq("activo", true),
    supabase.from("cuotas").select("importe, compra:compras_cuotas(ambito, moneda, anulado_en)").eq("mes", iso(desde)),
    supabase.from("reglas_hogar").select("ahorro_comun_mensual_objetivo").eq("hogar_id", hogarId).single(),
    supabase
      .from("gastos")
      .select("importe_ars, fecha")
      .eq("ambito", "familiar")
      .eq("es_vida_diaria", true)
      .eq("estado", "confirmado")
      .is("anulado_en", null)
      .gte("fecha", iso(hace3))
      .lt("fecha", iso(desde)),
    supabase
      .from("proyectos")
      .select("presupuesto_total, moneda, fecha_objetivo")
      .eq("estado", "activo")
      .eq("reservar_liquidez", true)
      .gte("fecha_objetivo", iso(desde))
      .lt("fecha_objetivo", iso(hasta)),
    supabase.rpc("totales_mes"),
    supabase.rpc("credito_personal"),
  ]);

  const mep: number | null = cot.data?.[0]?.valor ?? null;
  let usdSinCotizar = 0;
  const aArs = (importe: number, moneda: string) => {
    if (moneda === "ARS") return importe;
    if (moneda === "USD" && mep) return importe * mep;
    if (moneda === "USD") usdSinCotizar += importe;
    return 0;
  };

  // Ingresos: lo cobrado del mes; si una persona todavía no cargó nada, su ingreso fijo estimado.
  const porPersona = miembros.map((m) => {
    const reales = (ing.data ?? []).filter((i) => i.persona_id === m.id && i.tipo === "corriente");
    if (reales.length) {
      const importe = reales.reduce((a, i) => a + aArs(Number(i.importe_real ?? i.importe_estimado), i.moneda), 0);
      return { id: m.id, nombre: m.nombre, importe, estimado: reales.some((i) => i.estado !== "confirmado") };
    }
    const est = (ingFijos.data ?? []).filter((i) => i.persona_id === m.id);
    return {
      id: m.id,
      nombre: m.nombre,
      importe: est.reduce((a, i) => a + aArs(Number(i.importe_estimado), i.moneda), 0),
      estimado: true,
    };
  });
  const ingresosComunes = [...(ing.data ?? []).filter((i) => !i.persona_id && i.tipo === "corriente")].reduce(
    (a, i) => a + aArs(Number(i.importe_real ?? i.importe_estimado), i.moneda),
    0,
  );
  const totalIngresos = porPersona.reduce((a, p) => a + p.importe, 0) + ingresosComunes;

  const fijosComunes = (fijos.data ?? [])
    .filter((f) => f.ambito === "familiar")
    .reduce((a, f) => a + aArs(Number(f.importe_estimado), f.moneda) * (FACTOR[f.periodicidad] ?? 1), 0);
  type FilaCuota = { importe: number; compra: { ambito: string; moneda: string; anulado_en: string | null } | null };
  const cuotasComunes = ((cuotas.data ?? []) as unknown as FilaCuota[])
    .filter((c) => c.compra?.ambito === "familiar" && !c.compra.anulado_en)
    .reduce((a, c) => a + aArs(Number(c.importe), c.compra!.moneda), 0);
  const ahorro = Number(reglas.data?.ahorro_comun_mensual_objetivo ?? 0);
  const reservas = (proyectos.data ?? []).reduce((a, p) => a + aArs(Number(p.presupuesto_total), p.moneda), 0);
  const cotidianoEstimado = (cotidiano.data ?? []).reduce((a, g) => a + Number(g.importe_ars ?? 0), 0) / 3;

  const comprometido = fijosComunes + cuotasComunes + ahorro + reservas + cotidianoEstimado;
  const disponible = Math.max(totalIngresos - comprometido, 0);
  const ingresoPersonal = porPersona.reduce((a, p) => a + p.importe, 0);

  type Total = { persona_id: string; gastos_individuales_ars: number };
  type Credito = { persona_id: string; saldo_ars: number };
  const tot = (totales.data ?? []) as Total[];
  const cre = (credito.data ?? []) as Credito[];

  return {
    mes: desde.toLocaleDateString("es-AR", { month: "long", year: "numeric" }),
    mep,
    ingresos: { total: totalIngresos, porPersona, usdSinCotizar },
    bloques: [
      { nombre: "Gastos fijos", importe: fijosComunes, color: "#0A3F86" },
      { nombre: "Cuotas", importe: cuotasComunes, color: "#3D7FD6" },
      { nombre: "Ahorro común · pagarse primero", importe: ahorro, color: "#1E7B3E" },
      { nombre: "Reserva de proyectos", importe: reservas, color: "#C2570C" },
      { nombre: "Cotidiano estimado", importe: cotidianoEstimado, color: "#8E8E93" },
      { nombre: "Disponible individual", importe: disponible, color: "#BFE3CB" },
    ],
    disponible,
    porPersona: porPersona.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      delMes: ingresoPersonal ? (disponible * p.importe) / ingresoPersonal : disponible / Math.max(miembros.length, 1),
      credito: Number(cre.find((c) => c.persona_id === p.id)?.saldo_ars ?? 0),
      usado: Number(tot.find((t) => t.persona_id === p.id)?.gastos_individuales_ars ?? 0),
    })),
    cubierto: totalIngresos >= comprometido,
  };
}
