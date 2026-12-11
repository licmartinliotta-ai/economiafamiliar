"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import type { Miembro } from "@/lib/contexto";
import { Aviso, Boton, Campo } from "@/components/ui";

export function PasoHogar({
  hogar,
  miembros,
}: {
  hogar: { id: string; nombre: string; codigo_invitacion: string | null } | null;
  miembros: Miembro[];
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("Nuestra casa");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function rpc(fn: "crear_hogar" | "unirse_hogar", args: Record<string, string>) {
    setError(null);
    setTrabajando(true);
    const { error } = await crearClienteNavegador().rpc(fn, args);
    setTrabajando(false);
    if (error) return setError(error.message);
    router.refresh();
  }

  if (hogar) {
    return (
      <div className="space-y-3 text-sm">
        <p>
          Hogar <strong>{hogar.nombre}</strong> · {miembros.map((m) => (m.es_yo ? `${m.nombre} (vos)` : m.nombre)).join(" y ")}
        </p>
        {miembros.length < 2 && hogar.codigo_invitacion && (
          <Aviso>
            Pasale este código a tu pareja para que se sume después de crear su cuenta:{" "}
            <code className="font-semibold tracking-wider">{hogar.codigo_invitacion}</code>. Se usa una sola vez.
          </Aviso>
        )}
        {miembros.length === 2 && (
          <p className="text-slate-600">
            Arrancan con el modelo de <strong>economía abierta</strong>: primero se cubre lo común y lo que
            queda es el disponible para lo personal. Pueden cambiarlo más adelante de común acuerdo.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          rpc("crear_hogar", { p_nombre: nombre });
        }}
        className="space-y-3"
      >
        <h3 className="font-medium text-sm">Crear el hogar</h3>
        <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <Boton disabled={trabajando}>Crear</Boton>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          rpc("unirse_hogar", { p_codigo: codigo });
        }}
        className="space-y-3"
      >
        <h3 className="font-medium text-sm">Sumarme con un código</h3>
        <Campo etiqueta="Código de invitación" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} required />
        <Boton variante="secundario" disabled={trabajando}>Sumarme</Boton>
      </form>
      {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
    </div>
  );
}
