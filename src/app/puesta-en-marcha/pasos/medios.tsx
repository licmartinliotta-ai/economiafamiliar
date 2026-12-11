"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Aviso, Boton, Campo, Selector } from "@/components/ui";

export type Medio = {
  id: string;
  alias: string;
  tipo: string;
  emisor: string | null;
  red: string | null;
  titular_id: string | null;
  compartido: boolean;
  ultimos4: string | null;
  moneda: string;
};

const TIPOS: Record<string, string> = {
  credito: "Tarjeta de crédito",
  debito: "Tarjeta de débito",
  billetera: "Billetera virtual",
  transferencia: "Transferencia",
  efectivo: "Efectivo",
};

export function PasoMedios({
  medios,
  usuarioId,
  nombres,
}: {
  medios: Medio[];
  usuarioId: string;
  nombres: Record<string, string>;
}) {
  const router = useRouter();
  const [alias, setAlias] = useState("");
  const [tipo, setTipo] = useState("credito");
  const [emisor, setEmisor] = useState("");
  const [red, setRed] = useState("");
  const [ultimos4, setUltimos4] = useState("");
  const [compartido, setCompartido] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (ultimos4 && !/^\d{4}$/.test(ultimos4)) return setError("Solo los últimos 4 dígitos, nunca el número completo.");
    setTrabajando(true);
    const supabase = crearClienteNavegador();
    const { data: perfil } = await supabase.from("perfiles").select("hogar_id").eq("id", usuarioId).single();
    const { error } = await supabase.from("medios_pago").insert({
      hogar_id: perfil?.hogar_id,
      alias: alias.trim(),
      tipo,
      emisor: emisor.trim() || null,
      red: red.trim() || null,
      ultimos4: ultimos4 || null,
      titular_id: usuarioId,
      compartido,
    });
    setTrabajando(false);
    if (error) return setError(error.message);
    setAlias("");
    setUltimos4("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {medios.length > 0 && (
        <ul className="divide-y divide-slate-100 text-sm">
          {medios.map((m) => (
            <li key={m.id} className="py-2 flex justify-between">
              <span>
                <strong>{m.alias}</strong>{" "}
                <span className="text-slate-500">
                  · {TIPOS[m.tipo] ?? m.tipo}
                  {m.ultimos4 && ` ·••• ${m.ultimos4}`}
                </span>
              </span>
              <span className="text-slate-500">{m.compartido ? "Compartido" : nombres[m.titular_id!] ?? ""}</span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Alias" placeholder="Ej.: Visa Santander" value={alias} onChange={(e) => setAlias(e.target.value)} required />
        <Selector etiqueta="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        <Campo etiqueta="Banco o emisor" placeholder="Santander, BBVA…" value={emisor} onChange={(e) => setEmisor(e.target.value)} />
        <Campo etiqueta="Red" placeholder="Visa, Mastercard, Amex…" value={red} onChange={(e) => setRed(e.target.value)} />
        <Campo
          etiqueta="Últimos 4 dígitos (opcional)"
          inputMode="numeric"
          maxLength={4}
          value={ultimos4}
          onChange={(e) => setUltimos4(e.target.value)}
          ayuda="Nunca guardamos el número completo ni el código de seguridad."
        />
        <label className="flex items-center gap-2 text-sm self-center">
          <input type="checkbox" checked={compartido} onChange={(e) => setCompartido(e.target.checked)} />
          Lo usamos los dos
        </label>
        {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
        <div className="sm:col-span-2">
          <Boton disabled={trabajando}>Agregar medio de pago</Boton>
        </div>
      </form>
    </div>
  );
}
