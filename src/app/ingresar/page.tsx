"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Tarjeta, Campo, Boton, Aviso } from "@/components/ui";

export default function IngresarPage() {
  const router = useRouter();
  const [modo, setModo] = useState<"ingresar" | "registrarse">("ingresar");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setCargando(true);
    const supabase = crearClienteNavegador();
    if (modo === "ingresar") {
      const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
      setCargando(false);
      if (error) return setError("El email o la contraseña no coinciden.");
      router.replace("/doble-factor");
      router.refresh();
    } else {
      if (clave.length < 12) {
        setCargando(false);
        return setError("Usá una contraseña de al menos 12 caracteres.");
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password: clave,
        options: {
          data: { nombre },
          emailRedirectTo: `${window.location.origin}/auth/confirmar`,
        },
      });
      setCargando(false);
      if (error) return setError(error.message);
      if (data.session) {
        router.replace("/doble-factor");
        router.refresh();
      } else {
        setInfo("Te enviamos un email para confirmar la cuenta. Después volvé a ingresar.");
      }
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <Tarjeta className="w-full max-w-sm">
        <h1 className="text-xl font-semibold mb-1">Finanzas en Pareja</h1>
        <p className="text-sm text-slate-500 mb-6">
          {modo === "ingresar" ? "Ingresá con tu cuenta." : "Creá tu cuenta."}
        </p>
        <form onSubmit={enviar} className="space-y-4">
          {modo === "registrarse" && (
            <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          )}
          <Campo etiqueta="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Campo
            etiqueta="Contraseña"
            type="password"
            autoComplete={modo === "ingresar" ? "current-password" : "new-password"}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            required
          />
          {error && <Aviso tipo="error">{error}</Aviso>}
          {info && <Aviso>{info}</Aviso>}
          <Boton type="submit" disabled={cargando} className="w-full">
            {cargando ? "Un momento…" : modo === "ingresar" ? "Ingresar" : "Crear cuenta"}
          </Boton>
        </form>
        <button
          type="button"
          className="mt-4 text-sm text-slate-500 hover:text-slate-800"
          onClick={() => setModo(modo === "ingresar" ? "registrarse" : "ingresar")}
        >
          {modo === "ingresar" ? "¿Primera vez? Crear cuenta" : "Ya tengo cuenta"}
        </button>
      </Tarjeta>
    </main>
  );
}
