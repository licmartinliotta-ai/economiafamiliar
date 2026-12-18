import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/contexto";
import { Marco } from "@/components/marco";
import { Bandeja, type Gasto } from "./bandeja";

export default async function BandejaPage({ searchParams }: { searchParams: Promise<{ nuevo?: string; mes?: string }> }) {
  const { nuevo, mes } = await searchParams;
  const { supabase, user, perfil, hogar, miembros } = await obtenerContexto();
  if (!perfil?.clave_publica || !hogar) redirect("/puesta-en-marcha");

  const base = mes && /^\d{4}-\d{2}$/.test(mes) ? new Date(`${mes}-01T12:00:00`) : new Date();
  const desde = new Date(base.getFullYear(), base.getMonth(), 1).toISOString().slice(0, 10);
  const hasta = new Date(base.getFullYear(), base.getMonth() + 1, 1).toISOString().slice(0, 10);

  const [gastos, medios, categorias, proyectos, comercios] = await Promise.all([
    supabase
      .from("gastos")
      .select(
        "id, fecha, importe_total, importe_neto, moneda, importe_ars, medio_pago_id, pagado_por, ambito, corresponde_a, frecuencia, fuente_fondos, reintegrable, estado, origen, comercio_id, numero_comprobante, motivo, categoria_id, comprobante_ruta, detalle_cif, es_vida_diaria, proyecto_id",
      )
      .is("anulado_en", null)
      .or(`estado.eq.borrador,and(fecha.gte.${desde},fecha.lt.${hasta})`)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false }),
    supabase.from("medios_pago").select("id, alias, tipo, compartido, ultimos4").eq("activo", true).order("alias"),
    supabase.from("categorias").select("id, nombre, alias, es_esencial, es_vida_diaria").eq("activa", true).order("nombre"),
    supabase.from("proyectos").select("id, nombre, ambito, titular_id").eq("estado", "activo"),
    supabase.from("comercios").select("id, marca, razon_social, categoria_sugerida_id"),
  ]);

  const pendientes = (gastos.data ?? []).filter((g) => g.estado === "borrador").length;

  return (
    <Marco miembros={miembros} nombre={perfil.nombre} pendientes={pendientes}>
      <Bandeja
        usuarioId={user.id}
        hogarId={hogar.id}
        clavePublica={perfil.clave_publica}
        mes={base.toLocaleDateString("es-AR", { month: "long", year: "numeric" })}
        gastos={(gastos.data ?? []) as Gasto[]}
        medios={medios.data ?? []}
        categorias={categorias.data ?? []}
        proyectos={(proyectos.data ?? []).filter((p) => p.nombre)}
        comercios={comercios.data ?? []}
        miembros={miembros}
        abrirNuevo={nuevo === "1"}
      />
    </Marco>
  );
}
