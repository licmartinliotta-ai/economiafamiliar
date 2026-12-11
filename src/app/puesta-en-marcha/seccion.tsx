import type { ReactNode } from "react";

export function Seccion({
  id,
  numero,
  titulo,
  hecho,
  abierta,
  bloqueada,
  children,
}: {
  id?: string;
  numero: number;
  titulo: string;
  hecho?: boolean;
  abierta?: boolean;
  bloqueada?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      id={id}
      open={abierta}
      className="bg-white rounded-xl border border-slate-200 shadow-sm group"
    >
      <summary
        className={`list-none cursor-pointer p-4 flex items-center gap-3 ${bloqueada ? "pointer-events-none opacity-50" : ""}`}
      >
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-medium ${
            hecho ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          {hecho ? "✓" : numero}
        </span>
        <span className="font-medium">{titulo}</span>
        {bloqueada && <span className="text-xs text-slate-500 ml-auto">Primero el paso anterior</span>}
      </summary>
      {!bloqueada && <div className="px-4 pb-4 border-t border-slate-100 pt-4">{children}</div>}
    </details>
  );
}
