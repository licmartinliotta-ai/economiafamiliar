import { obtenerContexto } from "@/lib/contexto";
import { Encabezado } from "@/components/encabezado";
import { PasoClaves } from "./pasos/claves";
import { PasoHogar } from "./pasos/hogar";
import { PasoCuentas, type Cuenta } from "./pasos/cuentas";
import { PasoMedios, type Medio } from "./pasos/medios";
import { PasoIngresos, type IngresoFijo } from "./pasos/ingresos";
import { PasoReglas, type Reglas } from "./pasos/reglas";
import { Seccion } from "./seccion";

export default async function PuestaEnMarchaPage() {
  const { supabase, user, perfil, hogar, miembros } = await obtenerContexto();
  const tieneClaves = !!perfil?.clave_publica;

  let cuentas: Cuenta[] = [];
  let medios: Medio[] = [];
  let ingresos: IngresoFijo[] = [];
  let reglas: Reglas | null = null;
  if (hogar) {
    const [c, m, i, r] = await Promise.all([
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
    reglas = r.data;
  }

  const nombres = Object.fromEntries(miembros.map((m) => [m.id, m.es_yo ? "Vos" : m.nombre]));

  return (
    <>
      <Encabezado hogar={hogar?.nombre} />
      <main className="max-w-3xl mx-auto p-4 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Puesta en marcha</h1>
          <p className="text-sm text-slate-600">
            Lo hacemos una vez entre los dos. Cada paso se puede revisar y corregir después.
          </p>
        </div>

        <Seccion numero={1} titulo="Tus claves de cifrado" hecho={tieneClaves} abierta={!tieneClaves}>
          <PasoClaves usuarioId={user.id} perfil={perfil} />
        </Seccion>

        <Seccion numero={2} titulo="El hogar" hecho={!!hogar && miembros.length === 2} abierta={tieneClaves && !hogar} bloqueada={!tieneClaves}>
          <PasoHogar hogar={hogar} miembros={miembros} />
        </Seccion>

        <Seccion numero={3} titulo="Cuentas" hecho={cuentas.length > 0} bloqueada={!hogar} abierta={!!hogar && cuentas.length === 0}>
          <PasoCuentas cuentas={cuentas} usuarioId={user.id} nombres={nombres} clavePublica={perfil?.clave_publica ?? null} />
        </Seccion>

        <Seccion numero={4} titulo="Tarjetas y medios de pago" hecho={medios.length > 0} bloqueada={!hogar}>
          <PasoMedios medios={medios} usuarioId={user.id} nombres={nombres} />
        </Seccion>

        <Seccion numero={5} titulo="Ingresos fijos" hecho={ingresos.length > 0} bloqueada={!hogar}>
          <PasoIngresos ingresos={ingresos} usuarioId={user.id} nombres={nombres} />
        </Seccion>

        <Seccion id="reglas" numero={6} titulo="Acuerdos y umbrales" hecho={!!reglas?.ahorro_comun_mensual_objetivo} bloqueada={!hogar}>
          {reglas && hogar && <PasoReglas reglas={reglas} hogarId={hogar.id} />}
        </Seccion>
      </main>
    </>
  );
}
