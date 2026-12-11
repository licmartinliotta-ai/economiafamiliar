import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/contexto";
import { Encabezado } from "@/components/encabezado";
import { Tarjeta } from "@/components/ui";

export default async function InicioPage() {
  const { supabase, perfil, hogar, miembros } = await obtenerContexto();
  if (!perfil?.clave_publica || !hogar) redirect("/puesta-en-marcha");

  const { data: reglas } = await supabase
    .from("reglas_hogar")
    .select("ahorro_comun_mensual_objetivo")
    .eq("hogar_id", hogar.id)
    .single();

  return (
    <>
      <Encabezado hogar={hogar.nombre} />
      <main className="max-w-4xl mx-auto p-4 space-y-4">
        <Tarjeta>
          <h1 className="text-lg font-semibold">Hola, {perfil.nombre}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {miembros.length < 2
              ? "Todavía falta que se sume tu pareja al hogar."
              : `Hogar compartido con ${miembros.find((m) => !m.es_yo)?.nombre}.`}
          </p>
        </Tarjeta>
        {!reglas?.ahorro_comun_mensual_objetivo && (
          <Tarjeta>
            <p className="text-sm text-slate-700">
              Falta definir el <strong>ahorro común mensual objetivo</strong>. Lo necesitamos para calcular
              cuánto queda disponible para lo personal, después de cubrir lo común.
            </p>
            <Link href="/puesta-en-marcha#reglas" className="text-sm text-blue-700 mt-2 inline-block">
              Definirlo ahora
            </Link>
          </Tarjeta>
        )}
        <Tarjeta>
          <p className="text-sm text-slate-500">
            El resumen del mes (ingresos familiares, lo común cubierto y el disponible individual de cada
            uno) llega en la próxima entrega, junto con la Bandeja.
          </p>
        </Tarjeta>
      </main>
    </>
  );
}
