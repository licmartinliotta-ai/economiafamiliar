"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo } from "@/components/ui";

export type Categoria = { id: string; nombre: string; es_esencial: boolean; es_vida_diaria: boolean; alias: string[] };

type Similar = { id: string; nombre: string; similitud: number; motivo: string };

export function PasoCategorias({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [esencial, setEsencial] = useState(false);
  const [vidaDiaria, setVidaDiaria] = useState(false);
  const [similares, setSimilares] = useState<Similar[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function crear(confirmar: boolean) {
    setError(null);
    const { data, error } = await crearClienteNavegador().rpc("crear_categoria", {
      p_nombre: nombre.trim(),
      p_es_esencial: esencial,
      p_es_vida_diaria: vidaDiaria,
      p_confirmar_aunque_similar: confirmar,
    });
    if (error) return setError(error.message);
    const r = data as { creada?: boolean; similares?: Similar[] } | null;
    if (r?.similares?.length && !r.creada) return setSimilares(r.similares);
    setSimilares(null);
    setNombre("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {categorias.map((c) => (
          <span key={c.id} className={`chip ${c.es_vida_diaria ? "c-blue" : "c-gray"}`} title={c.alias.join(", ")}>
            {c.nombre}
            {c.es_esencial && <span aria-label="esencial">·</span>}
          </span>
        ))}
      </div>
      <p className="muted text-xs">En azul, las de vida diaria (traslados, combustible, comidas, supermercado).</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          crear(false);
        }}
        className="grid gap-3 sm:grid-cols-2"
      >
        <Campo etiqueta="Nueva categoría" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <div className="flex flex-col justify-end gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={esencial} onChange={(e) => setEsencial(e.target.checked)} /> Esencial
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={vidaDiaria} onChange={(e) => setVidaDiaria(e.target.checked)} /> Vida diaria
          </label>
        </div>
        {similares && (
          <Aviso className="sm:col-span-2">
            Ya hay categorías parecidas: {similares.map((s) => s.nombre).join(", ")}. ¿La creamos igual?
            <div className="mt-2 flex gap-2">
              <Boton type="button" onClick={() => crear(true)}>Crear igual</Boton>
              <Boton type="button" variante="secundario" onClick={() => setSimilares(null)}>Usar la existente</Boton>
            </div>
          </Aviso>
        )}
        {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
        <div className="sm:col-span-2">
          <Boton>Agregar categoría</Boton>
        </div>
      </form>
    </div>
  );
}
