"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Aviso } from "@/components/ui";

export function VincularTelegram({ vinculado, bot }: { vinculado: boolean; bot: string }) {
  const router = useRouter();
  const [enlace, setEnlace] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generar() {
    setError(null);
    const { data, error } = await crearClienteNavegador().rpc("crear_vinculo_telegram");
    if (error) return setError(error.message);
    setEnlace(`https://t.me/${bot}?start=${data}`);
  }

  async function desvincular() {
    const { error } = await crearClienteNavegador().rpc("desvincular_telegram");
    if (error) return setError(error.message);
    router.refresh();
  }

  if (!bot) return <Aviso>El bot todavía no está configurado.</Aviso>;

  return (
    <div className="flex flex-col gap-3 items-start">
      {vinculado ? (
        <>
          <span className="chip c-green">Telegram vinculado</span>
          <button className="btn btn-s" onClick={desvincular}>Desvincular</button>
        </>
      ) : enlace ? (
        <>
          <a className="btn btn-p" href={enlace} target="_blank" rel="noreferrer">Abrir Telegram y vincular</a>
          <span className="muted text-xs">El enlace sirve una sola vez y vence en 15 minutos.</span>
        </>
      ) : (
        <button className="btn btn-p" onClick={generar}>Vincular mi Telegram</button>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}
