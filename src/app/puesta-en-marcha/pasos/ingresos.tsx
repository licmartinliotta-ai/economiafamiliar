"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { aNumero, dinero } from "@/lib/formato";
import { Aviso, Boton, Campo, Selector } from "@/components/ui";

export type IngresoFijo = {
  id: string;
  persona_id: string | null;
  concepto: string;
  importe_estimado: number;
  moneda: string;
  dia_estimado: number | null;
  indice_ajuste: string;
};

const AJUSTES: Record<string, string> = {
  manual: "Lo actualizo a mano",
  ipc: "Por inflación (IPC)",
  dolar: "Atado al dólar",
  ninguno: "No se ajusta",
};

export function PasoIngresos({
  ingresos,
  usuarioId,
  nombres,
}: {
  ingresos: IngresoFijo[];
  usuarioId: string;
  nombres: Record<string, string>;
}) {
  const router = useRouter();
  const [concepto, setConcepto] = useState("Sueldo");
  const [importe, setImporte] = useState("");
  const [moneda, setMoneda] = useState("ARS");
  const [dia, setDia] = useState("");
  const [ajuste, setAjuste] = useState("manual");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = aNumero(importe);
    if (!n || n <= 0) return setError("Cargá un importe mayor a cero.");
    setTrabajando(true);
    const supabase = crearClienteNavegador();
    const { data: perfil } = await supabase.from("perfiles").select("hogar_id").eq("id", usuarioId).single();
    const { error } = await supabase.from("ingresos_fijos").insert({
      hogar_id: perfil?.hogar_id,
      persona_id: usuarioId,
      concepto: concepto.trim(),
      importe_estimado: n,
      moneda,
      dia_estimado: dia ? Number(dia) : null,
      indice_ajuste: ajuste,
    });
    setTrabajando(false);
    if (error) return setError(error.message);
    setImporte("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Cada uno carga sus ingresos fijos, en neto (lo que llega a la cuenta). Los montos los ven los dos: sirven
        para calcular el disponible personal de cada uno. Los ingresos variables se cargan cuando llegan.
      </p>
      {ingresos.length > 0 && (
        <ul className="divide-y divide-slate-100 text-sm">
          {ingresos.map((i) => (
            <li key={i.id} className="py-2 flex justify-between">
              <span>
                <strong>{i.concepto}</strong>{" "}
                <span className="text-slate-500">· {i.persona_id ? nombres[i.persona_id] : "Común"}</span>
                {i.dia_estimado && <span className="text-slate-500"> · día {i.dia_estimado}</span>}
              </span>
              <span>{dinero(i.importe_estimado, i.moneda)}</span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} required />
        <Campo etiqueta="Importe neto mensual" inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} required />
        <Selector etiqueta="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
          <option value="ARS">Pesos</option>
          <option value="USD">Dólares (Exterior · Citibank)</option>
        </Selector>
        <Campo etiqueta="Día en que suele llegar" type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
        <Selector etiqueta="Ajuste" value={ajuste} onChange={(e) => setAjuste(e.target.value)}>
          {Object.entries(AJUSTES).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
        <div className="sm:col-span-2">
          <Boton disabled={trabajando}>Agregar ingreso</Boton>
        </div>
      </form>
    </div>
  );
}
