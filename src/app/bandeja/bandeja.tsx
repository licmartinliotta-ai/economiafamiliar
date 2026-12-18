"use client";

import { useEffect, useMemo, useState } from "react";
import { clavePrivadaDelDispositivo, descifrar } from "@/lib/cifrado";
import { dinero } from "@/lib/formato";
import type { Miembro } from "@/lib/contexto";
import type { CategoriaBase } from "@/lib/categorias";
import { Ficha, type DetalleIndividual } from "./ficha";

export type Gasto = {
  id: string;
  fecha: string;
  importe_total: number;
  importe_neto: number | null;
  moneda: string;
  importe_ars: number | null;
  medio_pago_id: string | null;
  pagado_por: string | null;
  ambito: "familiar" | "individual";
  corresponde_a: string | null;
  frecuencia: "spot" | "fijo" | "cuota";
  fuente_fondos: "ingreso_corriente" | "ahorro_propio" | "ahorro_comun";
  reintegrable: boolean;
  estado: "borrador" | "confirmado";
  origen: string;
  comercio_id: string | null;
  numero_comprobante: string | null;
  motivo: string | null;
  categoria_id: string | null;
  comprobante_ruta: string | null;
  detalle_cif: string | null;
  es_vida_diaria: boolean;
  proyecto_id: string | null;
};
export type Medio = { id: string; alias: string; tipo: string; compartido: boolean; ultimos4: string | null };
export type Proyecto = { id: string; nombre: string | null; ambito: string; titular_id: string | null };
export type Comercio = { id: string; marca: string | null; razon_social: string | null; categoria_sugerida_id: string | null };

type Filtro = "todos" | "familiar" | "individual" | "reintegrables";

export function Bandeja(props: {
  usuarioId: string;
  hogarId: string;
  clavePublica: string;
  mes: string;
  gastos: Gasto[];
  medios: Medio[];
  categorias: CategoriaBase[];
  proyectos: Proyecto[];
  comercios: Comercio[];
  miembros: Miembro[];
  abrirNuevo: boolean;
}) {
  const { gastos, categorias, comercios, medios, usuarioId, clavePublica } = props;
  const [sel, setSel] = useState<string | "nuevo" | null>(props.abrirNuevo ? "nuevo" : null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState("");
  const [detalles, setDetalles] = useState<Record<string, DetalleIndividual>>({});

  // El detalle de lo individual se descifra solo en este dispositivo.
  useEffect(() => {
    const privada = clavePrivadaDelDispositivo(usuarioId);
    if (!privada) return;
    (async () => {
      const r: Record<string, DetalleIndividual> = {};
      for (const g of gastos.filter((g) => g.detalle_cif)) {
        try {
          r[g.id] = await descifrar<DetalleIndividual>(clavePublica, privada, g.detalle_cif!);
        } catch {}
      }
      setDetalles(r);
    })();
  }, [gastos, usuarioId, clavePublica]);

  const nombreComercio = (g: Gasto) => {
    if (g.ambito === "individual") return detalles[g.id]?.comercio || "Gasto personal";
    const c = comercios.find((c) => c.id === g.comercio_id);
    return c?.marca ?? c?.razon_social ?? g.motivo ?? "Sin comercio";
  };
  const categoria = (g: Gasto) =>
    categorias.find((c) => c.id === (g.ambito === "individual" ? detalles[g.id]?.categoria_id : g.categoria_id))?.nombre;
  const medio = (id: string | null) => medios.find((m) => m.id === id)?.alias;

  const visibles = useMemo(() => {
    const t = buscar.trim().toLowerCase();
    return gastos.filter((g) => {
      if (filtro === "familiar" && g.ambito !== "familiar") return false;
      if (filtro === "individual" && g.ambito !== "individual") return false;
      if (filtro === "reintegrables" && !g.reintegrable) return false;
      if (!t) return true;
      const texto = `${nombreComercio(g)} ${g.motivo ?? ""} ${detalles[g.id]?.motivo ?? ""} ${g.importe_total}`.toLowerCase();
      return texto.includes(t);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gastos, filtro, buscar, detalles]);

  const porConfirmar = visibles.filter((g) => g.estado === "borrador");
  const confirmados = visibles.filter((g) => g.estado === "confirmado");
  const elegido = sel && sel !== "nuevo" ? gastos.find((g) => g.id === sel) ?? null : null;

  const pregunta = (g: Gasto) => {
    if (!g.categoria_id && !detalles[g.id]?.categoria_id) return "Revisar categoría";
    const m = medios.find((m) => m.id === g.medio_pago_id);
    if (m?.compartido && g.ambito === "familiar") return "¿De quién es?";
    return "Confirmar";
  };

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="lbl capitalize">{props.mes}</div>
          <h1 className="titulo">Bandeja de gastos</h1>
        </div>
        <div className="flex gap-2.5 flex-wrap">
          <button className="btn btn-p" onClick={() => setSel("nuevo")}>
            + Nuevo gasto
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2.5 items-center">
        <label htmlFor="buscar" className="sr-only">Buscar gasto</label>
        <input
          id="buscar"
          className="inp"
          placeholder="Buscar comercio, motivo o importe"
          style={{ flex: "1 1 260px", maxWidth: 360, borderRadius: 999, padding: "0 18px" }}
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <div className="seg" role="group" aria-label="Ámbito" style={{ flex: "0 1 420px" }}>
          {(
            [
              ["todos", "Todos"],
              ["familiar", "Familiar"],
              ["individual", "Individual"],
              ["reintegrables", "Reintegrables"],
            ] as [Filtro, string][]
          ).map(([v, t]) => (
            <button key={v} className={filtro === v ? "on" : ""} onClick={() => setFiltro(v)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-5 items-start">
        <div className="min-w-0 grid gap-4" style={{ flex: "999 1 600px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <Columna titulo="Por confirmar" cantidad={porConfirmar.length} chip="c-orange">
            {porConfirmar.length === 0 && <p className="muted text-sm px-1">Nada pendiente.</p>}
            {porConfirmar.map((g) => (
              <button key={g.id} className={`item ${sel === g.id ? "sel" : ""}`} onClick={() => setSel(g.id)}>
                <div className="flex justify-between gap-2 items-baseline">
                  <span className="font-bold text-[15px]">{nombreComercio(g)}</span>
                  <span className="font-bold text-[15px] num">{dinero(Number(g.importe_total), g.moneda)}</span>
                </div>
                <div className="muted text-[13px] mt-1">
                  {fecha(g.fecha)} · {medio(g.medio_pago_id) ?? "Sin medio"} · {g.origen === "telegram" ? "Telegram" : "Web"}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {categoria(g) && <span className="chip c-gray">{categoria(g)}</span>}
                  <span className="chip c-orange">{pregunta(g)}</span>
                </div>
              </button>
            ))}
          </Columna>

          <Columna titulo="Confirmados" cantidad={confirmados.length} chip="c-gray">
            {confirmados.length === 0 && <p className="muted text-sm px-1">Todavía no hay gastos este mes.</p>}
            {confirmados.map((g) => (
              <button key={g.id} className={`item ${sel === g.id ? "sel" : ""}`} onClick={() => setSel(g.id)}>
                <div className="flex justify-between gap-2 items-baseline">
                  <span className="font-semibold text-sm">{nombreComercio(g)}</span>
                  <span className="font-semibold text-sm num">{dinero(Number(g.importe_total), g.moneda)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categoria(g) && <span className="chip c-gray">{categoria(g)}</span>}
                  <span className="chip c-blue">
                    {g.reintegrable ? "Reintegrable" : g.ambito === "familiar" ? "Familiar" : "Individual"}
                    {g.frecuencia === "fijo" && " · fijo"}
                  </span>
                </div>
              </button>
            ))}
          </Columna>
        </div>

        {sel && (
          <Ficha
            key={sel}
            gasto={elegido}
            detalle={elegido ? detalles[elegido.id] : undefined}
            usuarioId={usuarioId}
            hogarId={props.hogarId}
            clavePublica={clavePublica}
            medios={medios}
            categorias={categorias}
            proyectos={props.proyectos}
            comercios={comercios}
            alCerrar={() => setSel(null)}
          />
        )}
      </div>
    </>
  );
}

function Columna({ titulo, cantidad, chip, children }: { titulo: string; cantidad: number; chip: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="rounded-[18px] p-3.5 flex flex-col gap-2.5" style={{ background: "#EBEBEF" }}>
      <div className="flex justify-between items-center px-1 pt-0.5 pb-1">
        <span className="font-bold text-[15px]">{titulo}</span>
        <span className={`chip ${chip}`}>{cantidad}</span>
      </div>
      {children}
    </section>
  );
}

function fecha(iso: string) {
  const hoy = new Date().toISOString().slice(0, 10);
  if (iso === hoy) return "Hoy";
  const [, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}`;
}
