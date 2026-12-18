import type { ReactNode } from "react";
import { MenuLateral } from "./menu-lateral";
import type { Miembro } from "@/lib/contexto";

/** Marco de la app con menú lateral, como en la maqueta. */
export function Marco({
  miembros,
  nombre,
  pendientes,
  children,
}: {
  miembros: Miembro[];
  nombre: string;
  pendientes?: number;
  children: ReactNode;
}) {
  const yo = miembros.findIndex((m) => m.es_yo);
  return (
    <div className="flex flex-wrap min-h-screen">
      <MenuLateral
        nombre={nombre}
        indicePersona={Math.max(yo, 0)}
        telegram={!!miembros[yo]?.telegram_vinculado}
        extras={
          pendientes
            ? { "/bandeja": <span className="chip c-orange ml-auto" style={{ padding: "2px 8px" }}>{pendientes}</span> }
            : undefined
        }
      />
      <main className="min-w-0 px-4 pt-2 pb-14 md:px-8 md:pt-8" style={{ flex: "999 1 560px" }}>
        <div className="max-w-[1120px] mx-auto flex flex-col gap-5">{children}</div>
      </main>
    </div>
  );
}
