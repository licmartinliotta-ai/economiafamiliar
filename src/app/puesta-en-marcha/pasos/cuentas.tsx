"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { cifrarPara } from "@/lib/cifrado";
import { aNumero, dinero } from "@/lib/formato";
import { Aviso, Boton, Campo, Selector } from "@/components/ui";

export type Cuenta = {
  id: string;
  nombre: string;
  tipo: string;
  titularidad: "comun" | "individual";
  titular_id: string | null;
  moneda: string;
  saldo_inicial: number | null;
  saldo_inicial_cif: string | null;
  compartir_saldo: boolean;
};

const TIPOS: Record<string, string> = {
  operativa: "Operativa (sueldo, gastos del día a día)",
  ahorro_comun: "Ahorro común",
  fondo_emergencia: "Fondo de emergencia",
  exterior: "Exterior · Citibank",
};

export function PasoCuentas({
  cuentas,
  usuarioId,
  nombres,
  clavePublica,
}: {
  cuentas: Cuenta[];
  usuarioId: string;
  nombres: Record<string, string>;
  clavePublica: string | null;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState("operativa");
  const [titularidad, setTitularidad] = useState<"comun" | "individual">("individual");
  const [moneda, setMoneda] = useState("ARS");
  const [saldo, setSaldo] = useState("");
  const [compartir, setCompartir] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const soloComun = tipo === "ahorro_comun" || tipo === "fondo_emergencia";
  const titularidadReal = soloComun ? "comun" : titularidad;
  const esPrivada = titularidadReal === "individual" && !compartir;

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const importe = aNumero(saldo);
    if (saldo && importe == null) return setError("El saldo no es un número válido.");
    if (esPrivada && importe != null && !clavePublica) return setError("Primero creá tus claves de cifrado.");
    setTrabajando(true);
    const supabase = crearClienteNavegador();
    const { data: perfil } = await supabase.from("perfiles").select("hogar_id").eq("id", usuarioId).single();
    const fila = {
      hogar_id: perfil?.hogar_id,
      nombre: nombre.trim(),
      tipo,
      titularidad: titularidadReal,
      titular_id: titularidadReal === "individual" ? usuarioId : null,
      moneda,
      compartir_saldo: titularidadReal === "individual" ? compartir : false,
      saldo_inicial: esPrivada ? null : importe,
      saldo_inicial_cif: esPrivada && importe != null ? await cifrarPara(clavePublica!, { saldo: importe }) : null,
      saldo_inicial_fecha: importe != null ? new Date().toISOString().slice(0, 10) : null,
    };
    const { error } = await supabase.from("cuentas").insert(fila);
    setTrabajando(false);
    if (error) return setError(error.message);
    setNombre("");
    setSaldo("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Aviso>
        Recomendación: mantengan el <strong>ahorro común</strong> y el <strong>fondo de emergencia</strong> en
        cuentas propias, separadas de las cuentas personales y de cualquier ahorro individual. Así cada peso tiene
        un destino claro y nadie usa sin querer un ahorro que no es suyo.
      </Aviso>

      {cuentas.length > 0 && (
        <ul className="divide-y divide-slate-100 text-sm">
          {cuentas.map((c) => (
            <li key={c.id} className="py-2 flex justify-between gap-3">
              <span>
                <strong>{c.nombre}</strong>{" "}
                <span className="text-slate-500">
                  · {TIPOS[c.tipo] ?? c.tipo} · {c.titularidad === "comun" ? "Común" : nombres[c.titular_id!] ?? "Individual"}
                </span>
              </span>
              <span className="text-slate-600 whitespace-nowrap">
                {c.saldo_inicial != null ? dinero(c.saldo_inicial, c.moneda) : c.saldo_inicial_cif ? "Saldo privado" : c.moneda}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={agregar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre" placeholder="Ej.: Santander caja de ahorro" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <Selector etiqueta="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        <Selector
          etiqueta="Titularidad"
          value={titularidadReal}
          disabled={soloComun}
          onChange={(e) => setTitularidad(e.target.value as "comun" | "individual")}
        >
          <option value="individual">Mía</option>
          <option value="comun">Común</option>
        </Selector>
        <Selector etiqueta="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
          <option value="ARS">Pesos</option>
          <option value="USD">Dólares</option>
        </Selector>
        <Campo
          etiqueta="Saldo de hoy (opcional)"
          inputMode="decimal"
          value={saldo}
          onChange={(e) => setSaldo(e.target.value)}
          ayuda={esPrivada ? "Se guarda cifrado: solo vos lo ves." : "Lo ven los dos."}
        />
        {titularidadReal === "individual" && (
          <label className="flex items-center gap-2 text-sm self-center">
            <input type="checkbox" checked={compartir} onChange={(e) => setCompartir(e.target.checked)} />
            Compartir el saldo con mi pareja
          </label>
        )}
        {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
        <div className="sm:col-span-2">
          <Boton disabled={trabajando}>Agregar cuenta</Boton>
        </div>
      </form>
    </div>
  );
}
