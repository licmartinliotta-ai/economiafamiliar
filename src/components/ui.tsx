import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("bg-white rounded-xl border border-slate-200 shadow-sm p-6", className)}>
      {children}
    </div>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-sm font-medium text-slate-700 mb-1">{etiqueta}</span>
      <input
        {...props}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      {ayuda && <span className="block text-xs text-slate-500 mt-1">{ayuda}</span>}
    </label>
  );
}

export function Selector({
  etiqueta,
  children,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-sm font-medium text-slate-700 mb-1">{etiqueta}</span>
      <select
        {...props}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {children}
      </select>
    </label>
  );
}

export function Boton({
  variante = "primario",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" }) {
  return (
    <button
      {...props}
      className={cx(
        "rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 transition-colors",
        variante === "primario"
          ? "bg-slate-900 text-white hover:bg-slate-700"
          : "border border-slate-300 text-slate-700 hover:bg-slate-50",
        className,
      )}
    />
  );
}

export function Aviso({
  tipo = "info",
  children,
  className,
}: {
  tipo?: "info" | "error";
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cx(
        "text-sm rounded-lg px-3 py-2",
        tipo === "error" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-700",
        className,
      )}
    >
      {children}
    </p>
  );
}
