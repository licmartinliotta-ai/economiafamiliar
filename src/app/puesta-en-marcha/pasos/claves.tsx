"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import {
  abrirClavePrivada,
  clavePrivadaDelDispositivo,
  generarClaves,
  olvidarEnDispositivo,
  recordarEnDispositivo,
  type ClavesGuardadas,
} from "@/lib/cifrado";
import type { Perfil } from "@/lib/contexto";
import { Aviso, Boton, Campo } from "@/components/ui";

export function PasoClaves({ usuarioId, perfil }: { usuarioId: string; perfil: Perfil | null }) {
  const router = useRouter();
  const [enDispositivo, setEnDispositivo] = useState<boolean | null>(null);
  const [frase, setFrase] = useState("");
  const [frase2, setFrase2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => setEnDispositivo(!!clavePrivadaDelDispositivo(usuarioId)), [usuarioId]);

  const tieneClaves = !!perfil?.clave_publica;

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (frase.length < 16) return setError("Usá una frase de al menos 16 caracteres (por ejemplo, cuatro palabras).");
    if (frase !== frase2) return setError("Las dos frases no coinciden.");
    setTrabajando(true);
    try {
      const { guardadas, privada } = await generarClaves(frase);
      const { error } = await crearClienteNavegador().from("perfiles").update(guardadas).eq("id", usuarioId);
      if (error) throw error;
      recordarEnDispositivo(usuarioId, privada);
      setEnDispositivo(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron guardar las claves.");
    } finally {
      setTrabajando(false);
    }
  }

  async function desbloquear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setTrabajando(true);
    try {
      const privada = await abrirClavePrivada(frase, perfil as unknown as ClavesGuardadas);
      recordarEnDispositivo(usuarioId, privada);
      setEnDispositivo(true);
      setFrase("");
    } catch {
      setError("La frase no es correcta.");
    } finally {
      setTrabajando(false);
    }
  }

  if (enDispositivo === null) return null;

  if (!tieneClaves) {
    return (
      <form onSubmit={crear} className="space-y-4">
        <p className="text-sm text-slate-600">
          El detalle de tus gastos individuales (comercio, motivo, categoría y comprobante) se cifra con una
          clave que solo vos tenés. Los montos siguen visibles para los dos, pero el detalle solo se puede
          leer en tus dispositivos.
        </p>
        <Aviso>
          Elegí una <strong>frase de resguardo</strong> y guardala en un lugar seguro (por ejemplo, tu gestor de
          contraseñas). La vas a necesitar para usar la app en un dispositivo nuevo. Si la perdés, nadie puede
          recuperar el detalle cifrado, ni siquiera nosotros.
        </Aviso>
        <Campo etiqueta="Frase de resguardo" type="password" autoComplete="new-password" value={frase} onChange={(e) => setFrase(e.target.value)} required />
        <Campo etiqueta="Repetí la frase" type="password" autoComplete="new-password" value={frase2} onChange={(e) => setFrase2(e.target.value)} required />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton disabled={trabajando}>{trabajando ? "Generando claves…" : "Crear mis claves"}</Boton>
      </form>
    );
  }

  if (!enDispositivo) {
    return (
      <form onSubmit={desbloquear} className="space-y-4">
        <p className="text-sm text-slate-600">
          Tus claves ya existen. Para leer tu detalle cifrado en este dispositivo, escribí tu frase de resguardo.
        </p>
        <Campo etiqueta="Frase de resguardo" type="password" autoComplete="current-password" value={frase} onChange={(e) => setFrase(e.target.value)} required />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton disabled={trabajando}>{trabajando ? "Verificando…" : "Activar en este dispositivo"}</Boton>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Tus claves están activas en este dispositivo.</p>
      <Boton
        variante="secundario"
        onClick={() => {
          olvidarEnDispositivo(usuarioId);
          setEnDispositivo(false);
        }}
      >
        Quitar la clave de este dispositivo
      </Boton>
    </div>
  );
}
