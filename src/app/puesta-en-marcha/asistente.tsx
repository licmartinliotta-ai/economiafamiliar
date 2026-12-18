"use client";

import { useState, type ReactNode } from "react";

export type Paso = {
  id: string;
  titulo: string;
  quien: string;
  hecho: boolean;
  bloqueado?: string;
  etiqueta: string;
  descripcion?: string;
  contenido?: ReactNode;
};

/** Lista de pasos a la izquierda y el paso elegido a la derecha (maqueta "Puesta en marcha"). */
export function Asistente({ pasos, inicial }: { pasos: Paso[]; inicial?: string }) {
  const primeroPendiente = pasos.find((p) => !p.hecho && !p.bloqueado)?.id ?? pasos[0].id;
  const [actual, setActual] = useState(inicial && pasos.some((p) => p.id === inicial) ? inicial : primeroPendiente);
  const paso = pasos.find((p) => p.id === actual)!;
  const hechos = pasos.filter((p) => p.hecho).length;
  const indice = pasos.findIndex((p) => p.id === actual);
  const siguiente = pasos.slice(indice + 1).find((p) => !p.bloqueado);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="lbl">Línea de base</div>
          <h1 className="titulo">Puesta en marcha</h1>
        </div>
        <div style={{ minWidth: 240, flex: "0 1 320px" }}>
          <div className="flex justify-between text-[13px]">
            <span className="font-semibold">
              {hechos} de {pasos.length} pasos
            </span>
            <span className="muted">Se guarda el avance</span>
          </div>
          <div className="track mt-2">
            <div className="h-full bg-[#0A66D8] rounded-full" style={{ width: `${(hechos / pasos.length) * 100}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-5 items-start">
        <ol aria-label="Pasos" className="list-none m-0 p-0 flex flex-col gap-1" style={{ flex: "1 1 300px" }}>
          {pasos.map((p, i) => {
            const estilo = p.hecho
              ? { background: "#1E7B3E", color: "#fff" }
              : p.id === actual
                ? { background: "#0A66D8", color: "#fff" }
                : { background: "#E8E8ED", color: "#4A4A4F" };
            return (
              <li key={p.id}>
                <button
                  className={`ps ${p.id === actual ? "on" : ""}`}
                  disabled={!!p.bloqueado}
                  onClick={() => setActual(p.id)}
                  aria-current={p.id === actual ? "step" : undefined}
                >
                  <span className="dot" style={estilo}>
                    {p.hecho ? "✓" : i + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-sm">{p.titulo}</span>
                    <span className="block muted text-xs mt-0.5">{p.bloqueado ?? p.quien}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="min-w-0 flex flex-col gap-4" style={{ flex: "999 1 520px" }}>
          <section className="card" style={{ padding: 24 }}>
            <div className="lbl">
              Paso {indice + 1} · {paso.etiqueta}
            </div>
            <h2 className="mt-1.5 text-[22px] font-bold">{paso.titulo}</h2>
            {paso.descripcion && <p className="muted text-sm mt-1.5">{paso.descripcion}</p>}
            <div className="mt-5">{paso.contenido}</div>
            {siguiente && (
              <div className="mt-6 pt-4 border-t border-[#F0F0F3] flex justify-end">
                <button className="btn btn-s" onClick={() => setActual(siguiente.id)}>
                  Seguir con {siguiente.titulo.toLowerCase()} →
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
