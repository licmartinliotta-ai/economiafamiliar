import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/contexto";
import { resumenDelMes } from "@/lib/resumen";
import { dinero } from "@/lib/formato";
import { Marco } from "@/components/marco";
import { Cabecera } from "@/components/ui";

const saludo = () => {
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }));
  return h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
};

export default async function InicioPage() {
  const { supabase, perfil, hogar, miembros } = await obtenerContexto();
  if (!perfil?.clave_publica || !hogar) redirect("/puesta-en-marcha");

  const [r, borradores, reglas] = await Promise.all([
    resumenDelMes(supabase, hogar.id, miembros),
    supabase.from("gastos").select("id", { count: "exact", head: true }).eq("estado", "borrador").is("anulado_en", null),
    supabase.from("reglas_hogar").select("ahorro_comun_mensual_objetivo").eq("hogar_id", hogar.id).single(),
  ]);
  const pendientes = borradores.count ?? 0;
  // Quien mira aparece primero (principio 4: sin ranking).
  const esYo = (id: string) => !!miembros.find((m) => m.id === id)?.es_yo;
  const personas = [...r.porPersona].sort((a, b) => Number(esYo(b.id)) - Number(esYo(a.id)));
  const flujo = r.bloques.filter((b) => b.importe > 0);
  const mitad = Math.ceil(flujo.length / 2);

  return (
    <Marco miembros={miembros} nombre={perfil.nombre} pendientes={pendientes}>
      <Cabecera
        etiqueta={
          <span className="flex flex-wrap items-center gap-2">
            Hogar · <span className="capitalize">{r.mes}</span>
            <span className="chip c-gray normal-case tracking-normal">Economía abierta</span>
          </span>
        }
        titulo={`${saludo()}, ${perfil.nombre}`}
      >
        <Link className="btn btn-p" href="/bandeja?nuevo=1">
          + Nuevo gasto
        </Link>
      </Cabecera>

      {(pendientes > 0 || !reglas.data?.ahorro_comun_mensual_objetivo || miembros.length < 2) && (
        <div className="flex flex-wrap gap-2.5">
          {pendientes > 0 && (
            <Link href="/bandeja" className="flex-[1_1_260px] flex items-center gap-2.5 px-4 py-3 rounded-[14px] bg-white text-[#1D1D1F] text-sm">
              <strong>{pendientes} gastos</strong>
              <span className="muted">por confirmar</span>
              <span className="ml-auto font-semibold text-[#0A66D8]">Ver →</span>
            </Link>
          )}
          {!reglas.data?.ahorro_comun_mensual_objetivo && (
            <Link href="/puesta-en-marcha?paso=reglas" className="flex-[1_1_340px] flex items-center gap-2.5 px-4 py-3 rounded-[14px] bg-white text-[#1D1D1F] text-sm">
              <strong>Falta un acuerdo:</strong>
              <span className="muted">el ahorro común mensual objetivo</span>
              <span className="ml-auto font-semibold text-[#0A66D8]">Definir →</span>
            </Link>
          )}
          {miembros.length < 2 && (
            <Link href="/puesta-en-marcha?paso=hogar" className="flex-[1_1_300px] flex items-center gap-2.5 px-4 py-3 rounded-[14px] bg-white text-[#1D1D1F] text-sm">
              <strong>Falta que se sume tu pareja</strong>
              <span className="ml-auto font-semibold text-[#0A66D8]">Ver código →</span>
            </Link>
          )}
        </div>
      )}

      <section className="card" aria-label="Primero lo común" style={{ padding: 24 }}>
        <div className="flex flex-wrap justify-between gap-4 items-start">
          <div>
            <div className="lbl">Ingresos familiares del mes</div>
            <div className="num mt-1.5" style={{ fontSize: 38, fontWeight: 700, letterSpacing: "-0.025em" }}>
              {dinero(r.ingresos.total)}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {r.ingresos.porPersona.map((p) => (
                <span key={p.id} className="chip c-gray">
                  {p.nombre} {dinero(p.importe)}
                  {p.estimado && " · estimado"}
                </span>
              ))}
              {r.ingresos.usdSinCotizar > 0 && (
                <span className="chip c-orange">USD {r.ingresos.usdSinCotizar} sin cotización MEP</span>
              )}
            </div>
          </div>
          {r.ingresos.total > 0 && (
            <span className={`chip ${r.cubierto ? "c-green" : "c-gray"}`} style={{ padding: "8px 12px", fontSize: 13 }}>
              {r.cubierto ? "Compromisos y objetivos cubiertos" : "Lo común todavía no está cubierto"}
            </span>
          )}
        </div>

        <h2 className="mt-5 text-[17px] font-bold">Primero lo común, después lo individual</h2>
        {flujo.length > 0 ? (
          <>
            <div role="img" aria-label="Distribución de los ingresos del mes en orden de prioridad" className="flex h-[26px] rounded-lg overflow-hidden mt-3 gap-0.5">
              {flujo.map((b) => (
                <div key={b.nombre} style={{ flex: `${b.importe} 1 0`, background: b.color }} />
              ))}
            </div>
            <div className="grid gap-x-8 mt-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
              {[flujo.slice(0, mitad), flujo.slice(mitad)].map((col, j) => (
                <div key={j}>
                  {col.map((b) => (
                    <div key={b.nombre} className="ln">
                      <span className="flex items-center">
                        <span className="sw" style={{ background: b.color }} />
                        {b.nombre}
                      </span>
                      <span className="num">{dinero(b.importe)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="muted text-sm mt-2">Cuando carguen ingresos y gastos fijos, acá se ve cómo se reparte el mes.</p>
        )}

        <div className="mt-4 p-[18px] rounded-[14px]" style={{ background: "#E6F4EA", color: "#145A2C" }}>
          <div className="text-[13px] font-semibold">Disponible individual total</div>
          <div className="num text-[30px] font-bold">
            {dinero(personas.reduce((a, p) => a + p.delMes + p.credito, 0))}
          </div>
          <div className="text-[13px]">
            {dinero(r.disponible)} de este mes + {dinero(personas.reduce((a, p) => a + p.credito, 0))} de crédito personal
          </div>
          <div className="grid gap-2.5 mt-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            {personas.map((p) => (
              <div key={p.id} className="px-3.5 py-3 rounded-xl bg-white text-[#1D1D1F] text-[13px]">
                <strong>
                  {p.nombre} · {dinero(p.delMes + p.credito)}
                </strong>
                <br />
                <span className="muted">
                  {dinero(p.delMes)} del mes + {dinero(p.credito)} de crédito
                  {p.usado > 0 && ` · usó ${dinero(p.usado)} en lo personal`}
                </span>
              </div>
            ))}
          </div>
          <div className="text-xs mt-2.5">
            Lo cotidiano ya está descontado. Lo no usado pasa al ahorro al cierre y queda como crédito personal.
          </div>
        </div>
      </section>

      {!r.mep && (
        <p className="muted text-xs">
          Todavía no hay cotización del dólar MEP cargada: los montos en dólares no se suman a los totales en pesos.
        </p>
      )}
    </Marco>
  );
}
