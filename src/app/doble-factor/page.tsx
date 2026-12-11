"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Tarjeta, Campo, Boton, Aviso } from "@/components/ui";

type Estado =
  | { paso: "cargando" }
  | { paso: "alta"; factorId: string; qr: string; secreto: string }
  | { paso: "validar"; factorId: string };

/**
 * El doble factor es obligatorio (D-arquitectura): sin aal2 la base no devuelve datos.
 * Si el usuario no tiene un factor TOTP verificado, se le da de alta; si lo tiene, se valida.
 */
export default function DobleFactorPage() {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>({ paso: "cargando" });
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const supabase = crearClienteNavegador();
    (async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return setError(error.message);
      const verificado = data.totp.find((f) => f.status === "verified");
      if (verificado) return setEstado({ paso: "validar", factorId: verificado.id });

      // Limpia altas a medio hacer antes de crear una nueva.
      for (const f of data.all.filter((f) => f.status === "unverified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const alta = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Autenticador",
      });
      if (alta.error) return setError(alta.error.message);
      setEstado({
        paso: "alta",
        factorId: alta.data.id,
        qr: alta.data.totp.qr_code,
        secreto: alta.data.totp.secret,
      });
    })();
  }, []);

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    if (estado.paso === "cargando") return;
    setEnviando(true);
    setError(null);
    const supabase = crearClienteNavegador();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: estado.factorId,
      code: codigo.trim(),
    });
    setEnviando(false);
    if (error) return setError("El código no es válido o venció. Probá con el siguiente.");
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <Tarjeta className="w-full max-w-sm">
        <h1 className="text-xl font-semibold mb-1">Doble factor</h1>
        {estado.paso === "cargando" && !error && <p className="text-sm text-slate-500">Cargando…</p>}
        {estado.paso === "alta" && (
          <div className="space-y-3 mb-4">
            <p className="text-sm text-slate-600">
              Escaneá el código con tu app de autenticación (Google Authenticator, 1Password, Authy…)
              y escribí el código de 6 dígitos.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={estado.qr} alt="Código QR del doble factor" className="mx-auto w-44 h-44" />
            <p className="text-xs text-slate-500 break-all">
              Si no podés escanearlo, cargá esta clave a mano: <code>{estado.secreto}</code>
            </p>
          </div>
        )}
        {estado.paso === "validar" && (
          <p className="text-sm text-slate-600 mb-4">Escribí el código de tu app de autenticación.</p>
        )}
        {estado.paso !== "cargando" && (
          <form onSubmit={verificar} className="space-y-4">
            <Campo
              etiqueta="Código"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              required
            />
            <Boton type="submit" disabled={enviando} className="w-full">
              {enviando ? "Verificando…" : "Verificar"}
            </Boton>
          </form>
        )}
        {error && <Aviso tipo="error" className="mt-4">{error}</Aviso>}
        <form action="/auth/salir" method="post" className="mt-4">
          <button className="text-sm text-slate-500 hover:text-slate-800">Salir</button>
        </form>
      </Tarjeta>
    </main>
  );
}
