"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const I = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  bandeja: "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z",
  balance: "M12 3v18M5 7h14M3 14l2-7 2 7a2 2 0 0 1-4 0zM17 14l2-7 2 7a2 2 0 0 1-4 0z",
  marcha: "M5 21V4h11l-2 4 2 4H5",
  ajustes: "M4 6h10M4 12h4M12 12h8M4 18h12",
};

function Icono({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const SECCIONES: { href: string; texto: string; icono: string }[] = [
  { href: "/", texto: "Inicio", icono: I.inicio },
  { href: "/bandeja", texto: "Bandeja", icono: I.bandeja },
  { href: "/balance", texto: "Balance", icono: I.balance },
  { href: "/puesta-en-marcha", texto: "Puesta en marcha", icono: I.marcha },
  { href: "/ajustes", texto: "Ajustes", icono: I.ajustes },
];

/** Las personas se distinguen con azul y violeta, con el mismo peso visual. */
export const COLOR_PERSONA = ["#0A66D8", "#6B46C1"];

export function MenuLateral({
  nombre,
  indicePersona,
  telegram,
  extras,
}: {
  nombre: string;
  indicePersona: number;
  telegram: boolean;
  extras?: Record<string, ReactNode>;
}) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones" className="flex flex-col gap-1 px-4 py-5 md:py-7" style={{ flex: "1 1 220px" }}>
      <div className="flex items-center gap-2.5 px-3 pb-4">
        <div className="w-8 h-8 rounded-[9px] bg-[#1D1D1F] text-white flex items-center justify-center font-bold text-[15px]">F</div>
        <div className="font-bold text-[15px]">Finanzas en Pareja</div>
      </div>
      <div className="flex flex-row flex-wrap md:flex-col gap-1">
        {SECCIONES.map((s) => {
          const activa = s.href === "/" ? ruta === "/" : ruta.startsWith(s.href);
          return (
            <Link key={s.href} href={s.href} className={`nav ${activa ? "on" : ""}`}>
              <Icono d={s.icono} />
              {s.texto}
              {extras?.[s.href]}
            </Link>
          );
        })}
      </div>
      <div className="hidden md:flex mt-auto pt-6 px-3 items-center gap-2.5">
        <div
          className="w-9 h-9 rounded-full text-white flex items-center justify-center font-bold text-sm"
          style={{ background: COLOR_PERSONA[indicePersona] ?? COLOR_PERSONA[0] }}
        >
          {nombre.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold">{nombre}</div>
          <div className="muted text-xs">{telegram ? "Telegram vinculado" : "Telegram sin vincular"}</div>
        </div>
        <form action="/auth/salir" method="post" className="ml-auto">
          <button className="muted text-xs hover:underline">Salir</button>
        </form>
      </div>
    </nav>
  );
}
