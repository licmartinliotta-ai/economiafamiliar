import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/contexto";
import { resumenDelMes } from "@/lib/resumen";
import { dinero } from "@/lib/formato";
import { Marco } from "@/components/marco";
import { Cabecera } from "@/components/ui";
import { COLOR_PERSONA } from "@/components/menu-lateral";

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Balance por persona (D20): cuánto ingresó cada uno, cuánto usó en lo personal y cuánto quedó
 * para el hogar. Economía abierta: todo es de todos; los montos se ven, el detalle de lo
 * individual sigue siendo de su dueño (D7).
 */
export default async function BalancePage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { supabase, perfil, hogar, miembros } = await obtenerContexto();
  if (!perfil?.clave_publica || !hogar) redirect("/puesta-en-marcha");
  const promedio = (await searchParams).periodo === "3m";

  const r = await resumenDelMes(supabase, hogar.id, miembros);
  const hoy = new Date();
  const meses = promedio ? [0, 1, 2].map((k) => new Date(hoy.getFullYear(), hoy.getMonth() - k, 1)) : [];

  // Promedio de 3 meses: el mes en curso y los dos anteriores.
  let ingresos3: Record<string, number> = {};
  let usado3: Record<string, number> = {};
  if (promedio) {
    const desde = meses[2];
    const hasta = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);
    const [ing, ...tot] = await Promise.all([
      supabase
        .from("ingresos")
        .select("persona_id, importe_real, importe_estimado, moneda")
        .eq("tipo", "corriente")
        .is("anulado_en", null)
        .gte("fecha", iso(desde))
        .lt("fecha", iso(hasta)),
      ...meses.map((m) => supabase.rpc("totales_mes", { p_mes: iso(m) })),
    ]);
    ingresos3 = {};
    for (const i of ing.data ?? []) {
      if (!i.persona_id) continue;
      const imp = Number(i.importe_real ?? i.importe_estimado);
      const ars = i.moneda === "ARS" ? imp : i.moneda === "USD" && r.mep ? imp * r.mep : 0;
      ingresos3[i.persona_id] = (ingresos3[i.persona_id] ?? 0) + ars / 3;
    }
    usado3 = {};
    for (const t of tot) {
      for (const f of (t.data ?? []) as { persona_id: string; gastos_individuales_ars: number }[]) {
        usado3[f.persona_id] = (usado3[f.persona_id] ?? 0) + Number(f.gastos_individuales_ars ?? 0) / 3;
      }
    }
  }

  const indice = (id: string) => Math.max(miembros.findIndex((m) => m.id === id), 0);
  const esYo = (id: string) => !!miembros.find((m) => m.id === id)?.es_yo;
  const personas = r.porPersona
    .map((p) => {
      const ingreso = promedio ? ingresos3[p.id] ?? 0 : r.ingresos.porPersona.find((i) => i.id === p.id)?.importe ?? 0;
      const usado = promedio ? usado3[p.id] ?? 0 : p.usado;
      return { ...p, ingreso, usado, estimado: !promedio && !!r.ingresos.porPersona.find((i) => i.id === p.id)?.estimado };
    })
    .sort((a, b) => Number(esYo(b.id)) - Number(esYo(a.id)));
  const totalIngreso = personas.reduce((a, p) => a + p.ingreso, 0);

  return (
    <Marco miembros={miembros} nombre={perfil.nombre}>
      <Cabecera
        etiqueta={<span className="capitalize">{promedio ? "Promedio mensual de los últimos 3 meses" : r.mes}</span>}
        titulo="Cómo se movió nuestra plata"
      >
        <div className="seg" role="group" aria-label="Período">
          <Link href="/balance" className={`seg-b ${promedio ? "" : "on"}`}>Este mes</Link>
          <Link href="/balance?periodo=3m" className={`seg-b ${promedio ? "on" : ""}`}>Promedio 3 meses</Link>
        </div>
      </Cabecera>

      {!promedio && r.ingresos.total > 0 && r.cubierto && (
        <div className="flex items-center gap-3 px-[18px] py-4 rounded-2xl" style={{ background: "#E6F4EA", color: "#145A2C" }}>
          <strong>Lo común quedó cubierto primero.</strong>
          <span>Lo personal de los dos sale de lo que quedó después.</span>
        </div>
      )}

      <section className="card" aria-label="Ingresos familiares">
        <div className="lbl">Ingresos familiares {promedio ? "por mes" : "del mes"}</div>
        <div className="num mt-1.5" style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>
          {dinero(promedio ? totalIngreso : r.ingresos.total)}
        </div>
      </section>

      <section aria-label="Lo de cada uno">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-[21px] font-bold">Lo de cada uno</h2>
          <span className="muted text-[13px]">Todo es de todos: esto solo muestra quién aportó qué</span>
        </div>
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
          {personas.map((p) => {
            const color = COLOR_PERSONA[indice(p.id)] ?? COLOR_PERSONA[0];
            const parte = totalIngreso ? p.ingreso / totalIngreso : 0;
            const usadoPct = p.delMes > 0 ? Math.min(100, Math.round((p.usado / p.delMes) * 100)) : 0;
            const margen = p.delMes - p.usado;
            return (
              <div key={p.id} className="card">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold"
                    style={{ background: color }}
                  >
                    {p.nombre.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="text-lg font-bold">{p.nombre}</div>
                  <span className="chip c-gray ml-auto">{Math.round(parte * 100)}% de los ingresos</span>
                </div>
                <div className="mt-4">
                  <div className="ln">
                    <span>Ingresó{p.estimado && <span className="muted"> · estimado</span>}</span>
                    <span className="num font-semibold">{dinero(p.ingreso)}</span>
                  </div>
                  <div className="ln">
                    <span>Usó en lo personal</span>
                    <span className="num font-semibold">{dinero(p.usado)}</span>
                  </div>
                  <div className="ln" style={{ border: 0 }}>
                    <span>Quedó para el hogar</span>
                    <span className="num font-bold">{dinero(p.ingreso - p.usado)}</span>
                  </div>
                </div>
                {!promedio && (
                  <div className="mt-2.5 p-4 rounded-[14px] bg-[#F5F5F7]">
                    <div className="flex justify-between items-baseline gap-2.5 text-[13px]">
                      <span>Disponible del mes</span>
                      <span className="num font-semibold">{dinero(p.delMes)}</span>
                    </div>
                    <div className="h-3 rounded-full overflow-hidden mt-2.5" style={{ background: "#E3E3E8" }}>
                      <div className="h-full rounded-full" style={{ width: `${usadoPct}%`, background: color }} />
                    </div>
                    <div className="flex justify-between mt-2 text-[13px]">
                      <span>Usado {dinero(p.usado)}</span>
                      <strong className="num">{margen >= 0 ? `Quedan ${dinero(margen)}` : `Por encima ${dinero(-margen)}`}</strong>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <details className="card" style={{ padding: "20px 24px" }}>
        <summary className="font-semibold cursor-pointer">Cómo leer esta pantalla</summary>
        <div className="grid gap-4 mt-3.5 text-sm leading-relaxed" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <div>
            <strong>Quedó para el hogar.</strong> Lo que ingresó cada uno menos lo que usó en lo personal. Así se ve quién aporta
            más sin que nadie lo tenga que decir.
          </div>
          <div>
            <strong>Disponible del mes.</strong> Lo que queda después de lo común, repartido según lo que ingresó cada uno. Es una
            referencia, no una regla.
          </div>
          <div>
            <strong>Lo personal es privado en su detalle.</strong> Los montos se ven; en qué se gastó, solo lo ve su dueño.
          </div>
          <div>
            <strong>Con ingresos variables, mirá el promedio.</strong> Un solo mes puede dar una imagen injusta.
          </div>
        </div>
      </details>
    </Marco>
  );
}
