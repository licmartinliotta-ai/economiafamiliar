import { obtenerContexto } from "@/lib/contexto";
import { Marco } from "@/components/marco";
import { Asistente, type Paso } from "./asistente";
import { PasoClaves } from "./pasos/claves";
import { PasoHogar } from "./pasos/hogar";
import { PasoCuentas, type Cuenta } from "./pasos/cuentas";
import { PasoMedios, type Medio } from "./pasos/medios";
import { PasoIngresos, type IngresoFijo } from "./pasos/ingresos";
import { PasoFijos, type GastoFijo } from "./pasos/fijos";
import { PasoCategorias, type Categoria } from "./pasos/categorias";
import { PasoReglas, type Reglas } from "./pasos/reglas";

export default async function PuestaEnMarchaPage({
  searchParams,
}: {
  searchParams: Promise<{ paso?: string }>;
}) {
  const { paso: inicial } = await searchParams;
  const { supabase, user, perfil, hogar, miembros } = await obtenerContexto();
  const tieneClaves = !!perfil?.clave_publica;

  let cuentas: Cuenta[] = [];
  let medios: Medio[] = [];
  let ingresos: IngresoFijo[] = [];
  let fijos: GastoFijo[] = [];
  let categorias: Categoria[] = [];
  let reglas: Reglas | null = null;
  if (hogar) {
    const [c, m, i, f, cat, r] = await Promise.all([
      supabase
        .from("cuentas")
        .select("id, nombre, tipo, titularidad, titular_id, moneda, saldo_inicial, saldo_inicial_cif, compartir_saldo")
        .eq("estado", "activa")
        .order("creado_en"),
      supabase
        .from("medios_pago")
        .select("id, alias, tipo, emisor, red, titular_id, compartido, ultimos4, moneda")
        .eq("activo", true)
        .order("creado_en"),
      supabase
        .from("ingresos_fijos")
        .select("id, persona_id, concepto, importe_estimado, moneda, dia_estimado, indice_ajuste")
        .eq("activo", true)
        .order("creado_en"),
      supabase
        .from("gastos_fijos")
        .select("id, ambito, titular_id, concepto, categoria_id, detalle_cif, periodicidad, dia_estimado, importe_estimado, moneda, indice_ajuste")
        .eq("activo", true)
        .order("creado_en"),
      supabase
        .from("categorias")
        .select("id, nombre, es_esencial, es_vida_diaria, alias")
        .eq("activa", true)
        .order("nombre"),
      supabase
        .from("reglas_hogar")
        .select(
          "ahorro_comun_mensual_objetivo, umbral_consulta_usd, umbral_individual_usd, limite_cuotas_pct, umbral_hormiga_ars, fondo_meses_objetivo, revision_dia_semana, dia_control_saldos",
        )
        .eq("hogar_id", hogar.id)
        .single(),
    ]);
    cuentas = c.data ?? [];
    medios = m.data ?? [];
    ingresos = i.data ?? [];
    fijos = f.data ?? [];
    categorias = cat.data ?? [];
    reglas = r.data;
  }

  const nombres = Object.fromEntries(miembros.map((m) => [m.id, m.es_yo ? "Vos" : m.nombre]));
  const sinHogar = !hogar ? "Primero el hogar" : undefined;
  const clavePublica = perfil?.clave_publica ?? null;

  const pasos: Paso[] = [
    {
      id: "claves",
      titulo: "Claves de cifrado",
      quien: "Cada uno",
      etiqueta: "cada uno por su cuenta",
      descripcion: "Protegen el detalle de lo individual: solo se puede leer en tus dispositivos.",
      hecho: tieneClaves,
      contenido: <PasoClaves usuarioId={user.id} perfil={perfil} />,
    },
    {
      id: "hogar",
      titulo: "El hogar",
      quien: "Uno lo crea, el otro se suma",
      etiqueta: "juntos",
      hecho: !!hogar && miembros.length === 2,
      bloqueado: tieneClaves ? undefined : "Primero las claves",
      contenido: <PasoHogar hogar={hogar} miembros={miembros} />,
    },
    {
      id: "cuentas",
      titulo: "Cuentas y saldos iniciales",
      quien: "Cada uno + juntos",
      etiqueta: "cada uno y juntos",
      descripcion: "Cargá tus cuentas y las comunes. Los saldos de tus cuentas personales quedan cifrados, salvo que elijas compartirlos.",
      hecho: cuentas.length > 0,
      bloqueado: sinHogar,
      contenido: <PasoCuentas cuentas={cuentas} usuarioId={user.id} nombres={nombres} clavePublica={clavePublica} />,
    },
    {
      id: "medios",
      titulo: "Medios de pago",
      quien: "Cada uno",
      etiqueta: "cada uno por su cuenta",
      hecho: medios.length > 0,
      bloqueado: sinHogar,
      contenido: <PasoMedios medios={medios} usuarioId={user.id} nombres={nombres} />,
    },
    {
      id: "ingresos",
      titulo: "Ingresos y aguinaldo",
      quien: "Cada uno · visibles para ambos",
      etiqueta: "cada uno por su cuenta",
      hecho: ingresos.length > 0,
      bloqueado: sinHogar,
      contenido: <PasoIngresos ingresos={ingresos} usuarioId={user.id} nombres={nombres} />,
    },
    {
      id: "fijos",
      titulo: "Gastos fijos",
      quien: "Juntos",
      etiqueta: "juntos",
      descripcion: "Lo que se paga todos los meses (o cada tanto) con un importe estimado. Cuando llega el real, se corrige y la proyección se recalcula.",
      hecho: fijos.length > 0,
      bloqueado: sinHogar,
      contenido: (
        <PasoFijos fijos={fijos} categorias={categorias} usuarioId={user.id} nombres={nombres} clavePublica={clavePublica} />
      ),
    },
    {
      id: "categorias",
      titulo: "Categorías",
      quien: "Juntos",
      etiqueta: "juntos",
      descripcion: "Arrancan con 24 categorías. Las de vida diaria nunca disparan avisos.",
      hecho: categorias.length > 0,
      bloqueado: sinHogar,
      contenido: <PasoCategorias categorias={categorias} />,
    },
    {
      id: "reglas",
      titulo: "Reglas",
      quien: "Juntos",
      etiqueta: "juntos",
      hecho: !!reglas?.ahorro_comun_mensual_objetivo,
      bloqueado: sinHogar,
      contenido: reglas && hogar ? <PasoReglas reglas={reglas} hogarId={hogar.id} /> : null,
    },
    { id: "inversiones", titulo: "Inversiones existentes", quien: "", etiqueta: "", hecho: false, bloqueado: "Llega en la etapa 3" },
    { id: "objetivos", titulo: "Objetivos", quien: "", etiqueta: "", hecho: false, bloqueado: "Llega en la etapa 3" },
    { id: "patrimonio", titulo: "Foto inicial de patrimonio", quien: "", etiqueta: "", hecho: false, bloqueado: "Llega en la etapa 3" },
  ];

  return (
    <Marco miembros={miembros} nombre={perfil?.nombre ?? ""}>
      <Asistente pasos={pasos} inicial={inicial} />
    </Marco>
  );
}
