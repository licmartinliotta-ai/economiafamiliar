import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Perfil = {
  id: string;
  nombre: string;
  hogar_id: string | null;
  clave_publica: string | null;
  clave_privada_cif: string | null;
  kdf_sal: string | null;
  kdf_params: { alg: "argon2id13"; ops: number; mem: number } | null;
};

export type Miembro = { id: string; nombre: string; telegram_vinculado: boolean; es_yo: boolean };

/** Carga la sesión, el perfil propio, el hogar y sus miembros. Redirige si no hay sesión. */
export async function obtenerContexto() {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/ingresar");

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, nombre, hogar_id, clave_publica, clave_privada_cif, kdf_sal, kdf_params")
    .eq("id", user.id)
    .single<Perfil>();

  let hogar: { id: string; nombre: string; codigo_invitacion: string | null } | null = null;
  let miembros: Miembro[] = [];
  if (perfil?.hogar_id) {
    const [h, m] = await Promise.all([
      supabase.from("hogares").select("id, nombre, codigo_invitacion").eq("id", perfil.hogar_id).single(),
      supabase.rpc("miembros_hogar"),
    ]);
    hogar = h.data;
    miembros = (m.data as Miembro[]) ?? [];
  }
  return { supabase, user, perfil, hogar, miembros };
}
