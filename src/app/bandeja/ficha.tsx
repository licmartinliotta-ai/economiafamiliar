"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { cifrarArchivoPara, cifrarPara } from "@/lib/cifrado";
import { sugerirCategoria, type CategoriaBase } from "@/lib/categorias";
import { aNumero } from "@/lib/formato";
import { Aviso, Campo, Segmentado, Selector } from "@/components/ui";
import type { Comercio, Gasto, Medio, Proyecto } from "./bandeja";

/** Lo que de un gasto individual solo puede leer su dueño (D9). */
export type DetalleIndividual = {
  comercio?: string;
  motivo?: string;
  categoria_id?: string | null;
  numero_comprobante?: string;
  comprobante_ruta?: string;
};

type Frecuencia = "spot" | "fijo" | "cuota";

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

export function Ficha({
  gasto,
  detalle,
  usuarioId,
  hogarId,
  clavePublica,
  medios,
  categorias,
  proyectos,
  comercios,
  alCerrar,
}: {
  gasto: Gasto | null;
  detalle?: DetalleIndividual;
  usuarioId: string;
  hogarId: string;
  clavePublica: string;
  medios: Medio[];
  categorias: CategoriaBase[];
  proyectos: Proyecto[];
  comercios: Comercio[];
  alCerrar: () => void;
}) {
  const router = useRouter();
  const ind = gasto?.ambito === "individual";
  const comercioActual = comercios.find((c) => c.id === gasto?.comercio_id);

  const [fecha, setFecha] = useState(gasto?.fecha ?? hoy());
  const [moneda, setMoneda] = useState(gasto?.moneda ?? "ARS");
  const [total, setTotal] = useState(gasto ? String(gasto.importe_total).replace(".", ",") : "");
  const [neto, setNeto] = useState(gasto?.importe_neto ? String(gasto.importe_neto).replace(".", ",") : "");
  const [comprobante, setComprobante] = useState((ind ? detalle?.numero_comprobante : gasto?.numero_comprobante) ?? "");
  const [medio, setMedio] = useState(gasto?.medio_pago_id ?? medios[0]?.id ?? "");
  const [comercio, setComercio] = useState((ind ? detalle?.comercio : comercioActual?.marca ?? comercioActual?.razon_social) ?? "");
  const [motivo, setMotivo] = useState((ind ? detalle?.motivo : gasto?.motivo) ?? "");
  const [categoria, setCategoria] = useState((ind ? detalle?.categoria_id : gasto?.categoria_id) ?? "");
  const [categoriaTocada, setCategoriaTocada] = useState(!!gasto);
  const [ambito, setAmbito] = useState<"familiar" | "individual">(gasto?.ambito ?? "familiar");
  const [reintegrable, setReintegrable] = useState(gasto?.reintegrable ?? false);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(gasto?.frecuencia ?? "spot");
  const [cuotas, setCuotas] = useState("3");
  const [fuente, setFuente] = useState<"ingreso_corriente" | "ahorro_comun">(
    gasto?.fuente_fondos === "ahorro_comun" ? "ahorro_comun" : "ingreso_corriente",
  );
  const [proyecto, setProyecto] = useState(gasto?.proyecto_id ?? "");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const sugerida = sugerirCategoria(`${comercio} ${motivo}`, categorias);
  const categoriaElegida = categorias.find((c) => c.id === categoria);
  const medioElegido = medios.find((m) => m.id === medio);

  // Mientras no la elijan a mano, la categoría sigue a la sugerencia (es solo una sugerencia).
  useEffect(() => {
    if (!categoriaTocada && sugerida) setCategoria(sugerida.id);
  }, [categoriaTocada, sugerida]);

  async function subirComprobante(supabase: ReturnType<typeof crearClienteNavegador>, individual: boolean) {
    if (!archivo) return null;
    const nombre = `${crypto.randomUUID()}${individual ? ".cif" : `.${archivo.name.split(".").pop()}`}`;
    const ruta = individual ? `${hogarId}/individual/${usuarioId}/${nombre}` : `${hogarId}/familiar/${nombre}`;
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    const cuerpo = individual ? await cifrarArchivoPara(clavePublica, bytes) : bytes;
    const { error } = await supabase.storage.from("comprobantes").upload(ruta, new Blob([cuerpo as BlobPart]), {
      contentType: individual ? "application/octet-stream" : archivo.type,
    });
    if (error) throw new Error(`No se pudo subir el comprobante: ${error.message}`);
    return ruta;
  }

  async function idComercio(supabase: ReturnType<typeof crearClienteNavegador>) {
    const nombre = comercio.trim();
    if (!nombre) return null;
    const existente = comercios.find((c) => (c.marca ?? c.razon_social ?? "").toLowerCase() === nombre.toLowerCase());
    if (existente) return existente.id;
    const { data, error } = await supabase
      .from("comercios")
      .insert({ hogar_id: hogarId, marca: nombre, categoria_sugerida_id: categoria || null })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  }

  async function guardar(estado: "confirmado" | "borrador") {
    setError(null);
    const importe = aNumero(total);
    const importeNeto = neto ? aNumero(neto) : null;
    if (!importe) return setError("Cargá el importe.");
    if (neto && importeNeto == null) return setError("El importe sin impuestos no es un número válido.");
    if (importeNeto != null && Math.abs(importeNeto) > Math.abs(importe))
      return setError("El importe sin impuestos no puede ser mayor al total.");
    setTrabajando(true);
    const supabase = crearClienteNavegador();
    try {
      const individual = ambito === "individual";
      const ruta = await subirComprobante(supabase, individual);
      const vidaDiaria = !!categoriaElegida?.es_vida_diaria;

      if (frecuencia === "cuota") {
        const n = Number(cuotas);
        if (!Number.isInteger(n) || n < 2 || n > 72) throw new Error("La cantidad de cuotas va de 2 a 72.");
        const [a, m] = fecha.split("-").map(Number);
        const { error } = await supabase.from("compras_cuotas").insert({
          hogar_id: hogarId,
          ambito,
          titular_id: individual ? usuarioId : null,
          descripcion: individual ? null : comercio.trim() || motivo.trim() || "Compra en cuotas",
          categoria_id: individual ? null : categoria || null,
          detalle_cif: individual
            ? await cifrarPara(clavePublica, { comercio, motivo, categoria_id: categoria || null })
            : null,
          medio_pago_id: medio || null,
          importe_total: importe,
          moneda,
          cantidad_cuotas: n,
          primera_cuota_mes: new Date(a, m - 1, 1).toLocaleDateString("en-CA"),
          con_interes: false,
          gasto_origen_id: gasto?.id ?? null,
          proyecto_id: proyecto || null,
        });
        if (error) throw error;
        if (gasto) {
          const { error: e2 } = await supabase
            .from("gastos")
            .update({ anulado_en: new Date().toISOString(), motivo_anulacion: "Pasó a compra en cuotas" })
            .eq("id", gasto.id);
          if (e2) throw e2;
        }
      } else {
        const fila = {
          hogar_id: hogarId,
          fecha,
          importe_total: importe,
          importe_neto: importeNeto,
          moneda,
          medio_pago_id: medio || null,
          pagado_por: gasto?.pagado_por ?? usuarioId,
          ambito,
          corresponde_a: individual ? usuarioId : null,
          frecuencia,
          fuente_fondos: individual ? "ingreso_corriente" : fuente,
          reintegrable,
          estado,
          comercio_id: individual ? null : await idComercio(supabase),
          numero_comprobante: individual ? null : comprobante || null,
          motivo: individual ? null : motivo || null,
          categoria_id: individual ? null : categoria || null,
          comprobante_ruta: individual ? null : ruta ?? gasto?.comprobante_ruta ?? null,
          detalle_cif: individual
            ? await cifrarPara(clavePublica, {
                comercio,
                motivo,
                categoria_id: categoria || null,
                numero_comprobante: comprobante || undefined,
                comprobante_ruta: ruta ?? detalle?.comprobante_ruta,
              } satisfies DetalleIndividual)
            : null,
          // En lo individual, la vida diaria la define la app del dueño (la base no ve la categoría).
          ...(individual ? { es_vida_diaria: vidaDiaria } : {}),
          proyecto_id: proyecto || null,
        };
        const { error } = gasto
          ? await supabase.from("gastos").update(fila).eq("id", gasto.id)
          : await supabase.from("gastos").insert({ ...fila, origen: "web" });
        if (error) throw error;
      }
      router.refresh();
      alCerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setTrabajando(false);
    }
  }

  async function descartar() {
    if (!gasto) return alCerrar();
    setTrabajando(true);
    const { error } = await crearClienteNavegador()
      .from("gastos")
      .update({ anulado_en: new Date().toISOString(), motivo_anulacion: "Descartado en la bandeja" })
      .eq("id", gasto.id);
    setTrabajando(false);
    if (error) return setError(error.message);
    router.refresh();
    alCerrar();
  }

  const proyectosVisibles = proyectos.filter((p) => p.ambito === "familiar" || p.titular_id === usuarioId);

  return (
    <aside className="card flex flex-col gap-4" aria-label="Ficha del gasto" style={{ flex: "1 1 340px", padding: 22 }}>
      <div className="flex justify-between items-start gap-2.5">
        <div>
          <div className="lbl">
            Ficha del gasto{gasto?.origen === "telegram" && " · desde Telegram"}
          </div>
          <div className="text-[22px] font-bold mt-1.5">{comercio || (gasto ? "Gasto" : "Nuevo gasto")}</div>
        </div>
        {gasto?.estado === "borrador" && <span className="chip c-orange">Borrador</span>}
        <button className="muted text-sm" onClick={alCerrar} aria-label="Cerrar la ficha">
          ✕
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <Selector etiqueta="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
          <option>ARS</option>
          <option>USD</option>
          <option>EUR</option>
        </Selector>
        <Campo etiqueta="Importe con impuestos" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
        <Campo etiqueta="Sin impuestos (opcional)" inputMode="decimal" placeholder="—" value={neto} onChange={(e) => setNeto(e.target.value)} />
        <Campo etiqueta="Comercio" value={comercio} onChange={(e) => setComercio(e.target.value)} />
        <Selector etiqueta="Medio de pago" value={medio} onChange={(e) => setMedio(e.target.value)}>
          <option value="">Sin medio</option>
          {medios.map((m) => (
            <option key={m.id} value={m.id}>
              {m.alias}
              {m.ultimos4 && ` ·· ${m.ultimos4}`}
            </option>
          ))}
        </Selector>
        <Campo etiqueta="Nº de comprobante (opcional)" placeholder="—" value={comprobante} onChange={(e) => setComprobante(e.target.value)} />
        <div className="field">
          <label htmlFor="f-archivo">Foto o PDF del ticket</label>
          <input id="f-archivo" type="file" accept="image/*,application/pdf" capture="environment" className="text-sm" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="f-cat">Categoría</label>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "#E8F0FC" }}>
          <select
            id="f-cat"
            className="bg-transparent font-bold text-[#0A55B5] flex-1 min-w-0"
            value={categoria}
            onChange={(e) => {
              setCategoria(e.target.value);
              setCategoriaTocada(true);
            }}
          >
            <option value="">Elegir…</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          {categoriaElegida && (
            <span className="text-xs text-[#0A55B5]">
              {!categoriaTocada && sugerida?.id === categoria ? "Sugerida" : "Elegida"}
              {categoriaElegida.es_vida_diaria ? " · vida diaria" : categoriaElegida.es_esencial ? " · esencial" : ""}
            </span>
          )}
        </div>
      </div>

      <Segmentado
        etiqueta="Ámbito"
        valor={ambito}
        opciones={[
          ["familiar", "Familiar"],
          ["individual", "Individual"],
        ]}
        onCambio={setAmbito}
        ayuda={
          ambito === "individual"
            ? "Tu pareja ve el monto; el comercio, el motivo, la categoría y el ticket solo vos."
            : medioElegido?.compartido
              ? "Tarjeta compartida: el gasto se imputa a quien lo consume, no a quien paga."
              : undefined
        }
      />

      <label className="flex items-center justify-between gap-3 min-h-11 text-sm cursor-pointer">
        <span>
          Reintegrable
          <span className="muted block text-xs">Lo devuelve una empresa: no cuenta en el hogar hasta cobrarse</span>
        </span>
        <input type="checkbox" className="w-[22px] h-[22px]" checked={reintegrable} onChange={(e) => setReintegrable(e.target.checked)} />
      </label>

      <Segmentado
        etiqueta="Frecuencia"
        valor={frecuencia}
        opciones={[
          ["spot", "Spot"],
          ["fijo", "Fijo"],
          ["cuota", "En cuotas"],
        ]}
        onCambio={setFrecuencia}
      />
      {frecuencia === "cuota" && (
        <Campo
          etiqueta="Cantidad de cuotas"
          type="number"
          min={2}
          max={72}
          value={cuotas}
          onChange={(e) => setCuotas(e.target.value)}
          ayuda="Cargá el total de la compra: cada cuota impacta en su mes."
        />
      )}

      {ambito === "familiar" && (
        <Segmentado
          etiqueta="Fuente de fondos"
          valor={fuente}
          opciones={[
            ["ingreso_corriente", "Ingreso del mes"],
            ["ahorro_comun", "Ahorro común"],
          ]}
          onCambio={setFuente}
          ayuda="Economía abierta: sin ahorro individual."
        />
      )}

      {proyectosVisibles.length > 0 && (
        <Selector etiqueta="Proyecto (opcional)" value={proyecto} onChange={(e) => setProyecto(e.target.value)}>
          <option value="">Ninguno</option>
          {proyectosVisibles.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </Selector>
      )}

      <Campo etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="flex gap-2.5 flex-wrap mt-1">
        <button className="btn btn-p" style={{ flex: "1 1 160px" }} disabled={trabajando} onClick={() => guardar("confirmado")}>
          {gasto?.estado === "confirmado" ? "Guardar cambios" : "Confirmar gasto"}
        </button>
        {!gasto && (
          <button className="btn btn-s" disabled={trabajando} onClick={() => guardar("borrador")}>
            Dejar para después
          </button>
        )}
        {gasto && (
          <button className="btn btn-s" style={{ flex: "0 1 120px" }} disabled={trabajando} onClick={descartar}>
            {gasto.estado === "borrador" ? "Descartar" : "Anular"}
          </button>
        )}
      </div>
    </aside>
  );
}
