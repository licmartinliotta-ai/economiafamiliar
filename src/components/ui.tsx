import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("card", className)}>{children}</section>;
}

export function Campo({
  etiqueta,
  ayuda,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  const idReal = id ?? `c-${etiqueta.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className={cx("field", className)}>
      <label htmlFor={idReal}>{etiqueta}</label>
      <input id={idReal} {...props} className="inp" />
      {ayuda && <span className="muted text-xs">{ayuda}</span>}
    </div>
  );
}

export function Selector({
  etiqueta,
  children,
  className,
  id,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string }) {
  const idReal = id ?? `s-${etiqueta.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className={cx("field", className)}>
      <label htmlFor={idReal}>{etiqueta}</label>
      <select id={idReal} {...props} className="inp">
        {children}
      </select>
    </div>
  );
}

export function Segmentado<T extends string>({
  etiqueta,
  valor,
  opciones,
  onCambio,
  ayuda,
}: {
  etiqueta: string;
  valor: T;
  opciones: [T, string][];
  onCambio: (v: T) => void;
  ayuda?: string;
}) {
  return (
    <div className="field">
      <span className="fl">{etiqueta}</span>
      <div className="seg" role="group" aria-label={etiqueta}>
        {opciones.map(([v, t]) => (
          <button key={v} type="button" className={v === valor ? "on" : ""} onClick={() => onCambio(v)}>
            {t}
          </button>
        ))}
      </div>
      {ayuda && <span className="muted text-xs">{ayuda}</span>}
    </div>
  );
}

export function Boton({
  variante = "primario",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" }) {
  return <button {...props} className={cx("btn", variante === "primario" ? "btn-p" : "btn-s", className)} />;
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
    <div role={tipo === "error" ? "alert" : undefined} className={cx(tipo === "error" ? "aviso-error" : "aviso", className)}>
      {children}
    </div>
  );
}

export function Cabecera({
  etiqueta,
  titulo,
  children,
}: {
  etiqueta?: ReactNode;
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {etiqueta && <div className="lbl">{etiqueta}</div>}
        <h1 className="titulo">{titulo}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </header>
  );
}
