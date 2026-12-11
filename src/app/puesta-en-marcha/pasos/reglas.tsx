"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { aNumero, DIAS } from "@/lib/formato";
import { Aviso, Boton, Campo, Selector } from "@/components/ui";

export type Reglas = {
  ahorro_comun_mensual_objetivo: number | null;
  umbral_consulta_usd: number;
  umbral_individual_usd: number;
  limite_cuotas_pct: number;
  umbral_hormiga_ars: number;
  fondo_meses_objetivo: number;
  revision_dia_semana: number;
  dia_control_saldos: number;
};

export function PasoReglas({ reglas, hogarId }: { reglas: Reglas; hogarId: string }) {
  const router = useRouter();
  const [v, setV] = useState(() =>
    Object.fromEntries(Object.entries(reglas).map(([k, x]) => [k, x == null ? "" : String(x)])),
  );
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const set = (k: keyof Reglas) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: e.target.value });

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(false);
    const cambios: Record<string, number | null> = {};
    for (const k of Object.keys(reglas)) {
      const n = aNumero(v[k]);
      if (v[k] && n == null) return setError("Revisá los números: hay un valor que no es válido.");
      cambios[k] = n;
    }
    setTrabajando(true);
    const { error } = await crearClienteNavegador().from("reglas_hogar").update(cambios).eq("hogar_id", hogarId);
    setTrabajando(false);
    if (error) return setError(error.message);
    setOk(true);
    router.refresh();
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <Aviso>
        Definan juntos el <strong>ahorro común mensual objetivo</strong>. Se separa primero, junto con fijos,
        cuotas y reservas de proyectos; lo que queda es el disponible para lo personal. Conviene que sea un
        monto que puedan sostener todos los meses: es mejor empezar bajo y subirlo en la revisión.
      </Aviso>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Ahorro común mensual objetivo (ARS)" inputMode="decimal" value={v.ahorro_comun_mensual_objetivo} onChange={set("ahorro_comun_mensual_objetivo")} />
        <Campo etiqueta="Fondo de emergencia (meses de gastos)" inputMode="decimal" value={v.fondo_meses_objetivo} onChange={set("fondo_meses_objetivo")} />
        <Campo etiqueta="Consultar gastos comunes desde (USD)" inputMode="decimal" value={v.umbral_consulta_usd} onChange={set("umbral_consulta_usd")} />
        <Campo etiqueta="Aviso de gasto individual importante (USD)" inputMode="decimal" value={v.umbral_individual_usd} onChange={set("umbral_individual_usd")} />
        <Campo etiqueta="Límite de cuotas (% del ingreso)" inputMode="decimal" value={v.limite_cuotas_pct} onChange={set("limite_cuotas_pct")} />
        <Campo etiqueta="Gastos hormiga hasta (ARS)" inputMode="decimal" value={v.umbral_hormiga_ars} onChange={set("umbral_hormiga_ars")} />
        <Selector etiqueta="Revisión semanal" value={v.revision_dia_semana} onChange={set("revision_dia_semana")}>
          {DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </Selector>
        <Selector etiqueta="Control de saldos" value={v.dia_control_saldos} onChange={set("dia_control_saldos")}>
          {DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </Selector>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {ok && <Aviso>Guardado.</Aviso>}
      <Boton disabled={trabajando}>Guardar</Boton>
    </form>
  );
}
