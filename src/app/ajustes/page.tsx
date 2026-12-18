import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/contexto";
import { Marco } from "@/components/marco";
import { Cabecera } from "@/components/ui";
import { VincularTelegram } from "./telegram";

export default async function AjustesPage() {
  const { perfil, hogar, miembros } = await obtenerContexto();
  if (!perfil || !hogar) redirect("/puesta-en-marcha");
  const yo = miembros.find((m) => m.es_yo);

  return (
    <Marco miembros={miembros} nombre={perfil.nombre}>
      <Cabecera titulo="Ajustes" />
      <section className="card" style={{ padding: 24 }}>
        <div className="lbl">Telegram</div>
        <h2 className="mt-1.5 text-[20px] font-bold">Bot privado</h2>
        <p className="muted text-sm mt-1.5">
          Cargá gastos con un mensaje (&quot;45000 nafta ypf visa&quot;), consultá el mes y recibí los avisos. El bot solo
          responde en tu chat privado y con tus permisos.
        </p>
        <div className="mt-4">
          <VincularTelegram vinculado={!!yo?.telegram_vinculado} bot={process.env.NEXT_PUBLIC_TELEGRAM_BOT ?? ""} />
        </div>
      </section>
    </Marco>
  );
}
