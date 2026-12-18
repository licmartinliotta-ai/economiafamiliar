"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { cifrarPara, clavePrivadaDelDispositivo, descifrar } from "@/lib/cifrado";
import { aNumero, dinero } from "@/lib/formato";
import { Aviso, Boton, Campo, Segmentado, Selector } from "@/components/ui";
import type { Categoria } from "./categorias";

export type GastoFijo = {
  id: string;
  ambito: "familiar" | "individual";
  titular_id: string | null;
  concepto: string | null;
  categoria_id: string | null;
  detalle_cif: string | null;
  periodicidad: string;
  dia_estimado: number | null;
  importe_estimado: number;
  moneda: string;
  indice_ajuste: string;
};

const PERIODOS: Record<string, string> = {
  mensual: "Mensual",
  bimestral: "Bimestral",
  trimestral: "Trimestral",
  semestral: "Semestral",
  anual: "Anual",
};
const AJUSTES: Record<string, string> = {
  ninguno: "No se ajusta",
  ipc: "Inflación (IPC)",
  icl: "Alquiler (ICL)",
  dolar: "Dólar",
  manual: "A mano",
};

type Detalle = { concepto: string; categoria_id: string | null };

export function PasoFijos({
  fijos,
  categorias,
  usuarioId,
  nombres,
  clavePublica,
}: {
  fijos: GastoFijo[];
  categorias: Categoria[];
  usuarioId: string;
  nombres: Record<string, string>;
  clavePublica: string | null;
}) {
  const router = useRouter();
  const [ambito, setAmbito] = useState<"familiar" | "individual">("familiar");
  const [concepto, setConcepto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [importe, setImporte] = useState("");
  const [moneda, setMoneda] = useState("ARS");
  const [periodicidad, setPeriodicidad] = useState("mensual");
  const [dia, setDia] = useState("");
  const [ajuste, setAjuste] = useState("ipc");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [propios, setPropios] = useState<Record<string, Detalle>>({});

  // Descifra en el dispositivo el detalle de los fijos individuales propios.
  useEffect(() => {
    const privada = clavePrivadaDelDispositivo(usuarioId);
    if (!privada || !clavePublica) return;
    (async () => {
      const r: Record<string, Detalle> = {};
      for (const f of fijos.filter((f) => f.detalle_cif && f.titular_id === usuarioId)) {
        try {
          r[f.id] = await descifrar<Detalle>(clavePublica, privada, f.detalle_cif!);
        } catch {}
      }
      setPropios(r);
    })();
  }, [fijos, usuarioId, clavePublica]);

  const nombreCategoria = (id: string | null) => categorias.find((c) => c.id === id)?.nombre;

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = aNumero(importe);
    if (!n || n <= 0) return setError("Cargá un importe estimado mayor a cero.");
    if (ambito === "individual" && !clavePublica) return setError("Primero creá tus claves de cifrado.");
    setTrabajando(true);
    const supabase = crearClienteNavegador();
    const { data: perfil } = await supabase.from("perfiles").select("hogar_id").eq("id", usuarioId).single();
    const individual = ambito === "individual";
    const { error } = await supabase.from("gastos_fijos").insert({
      hogar_id: perfil?.hogar_id,
      ambito,
      titular_id: individual ? usuarioId : null,
      concepto: individual ? null : concepto.trim(),
      categoria_id: individual ? null : categoria || null,
      detalle_cif: individual
        ? await cifrarPara(clavePublica!, { concepto: concepto.trim(), categoria_id: categoria || null })
        : null,
      periodicidad,
      dia_estimado: dia ? Number(dia) : null,
      importe_estimado: n,
      moneda,
      indice_ajuste: ajuste,
    });
    setTrabajando(false);
    if (error) return setError(error.message);
    setConcepto("");
    setImporte("");
    router.refresh();
  }

  const total = fijos.filter((f) => f.moneda === "ARS" && f.periodicidad === "mensual").reduce((a, f) => a + Number(f.importe_estimado), 0);

  return (
    <div className="space-y-4">
      {fijos.length > 0 && (
        <div>
          {fijos.map((f) => {
            const det = propios[f.id];
            const titulo = f.concepto ?? det?.concepto ?? "Gasto fijo personal";
            const cat = nombreCategoria(f.categoria_id ?? det?.categoria_id ?? null);
            return (
              <div key={f.id} className="ln">
                <span>
                  <strong>{titulo}</strong>{" "}
                  <span className="muted">
                    · {f.ambito === "familiar" ? "Familiar" : nombres[f.titular_id!]}
                    {cat && ` · ${cat}`} · {PERIODOS[f.periodicidad]}
                  </span>
                </span>
                <span className="num">{dinero(Number(f.importe_estimado), f.moneda)}</span>
              </div>
            );
          })}
          <div className="ln" style={{ border: 0 }}>
            <strong>Total mensual en pesos</strong>
            <strong className="num">{dinero(total)}</strong>
          </div>
        </div>
      )}
      <form onSubmit={agregar} className="grid gap-3 sm:grid-cols-2">
        <Segmentado
          etiqueta="Ámbito"
          valor={ambito}
          opciones={[
            ["familiar", "Familiar"],
            ["individual", "Individual"],
          ]}
          onCambio={setAmbito}
          ayuda={ambito === "individual" ? "El importe lo ven los dos; el concepto y la categoría solo vos." : undefined}
        />
        <Campo etiqueta="Concepto" placeholder="Expensas, prepaga, colegio…" value={concepto} onChange={(e) => setConcepto(e.target.value)} required />
        <Selector etiqueta="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Sin categoría</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </Selector>
        <Campo etiqueta="Importe estimado" inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} required />
        <Selector etiqueta="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
          <option value="ARS">Pesos</option>
          <option value="USD">Dólares</option>
        </Selector>
        <Selector etiqueta="Se paga" value={periodicidad} onChange={(e) => setPeriodicidad(e.target.value)}>
          {Object.entries(PERIODOS).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        <Campo etiqueta="Día estimado" type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
        <Selector etiqueta="Se ajusta por" value={ajuste} onChange={(e) => setAjuste(e.target.value)}>
          {Object.entries(AJUSTES).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        {error && <Aviso tipo="error" className="sm:col-span-2">{error}</Aviso>}
        <div className="sm:col-span-2">
          <Boton disabled={trabajando}>Agregar gasto fijo</Boton>
        </div>
      </form>
    </div>
  );
}
