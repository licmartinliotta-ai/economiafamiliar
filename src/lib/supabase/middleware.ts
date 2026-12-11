import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Rutas accesibles sin sesión. */
const PUBLICAS = ["/ingresar", "/auth"];
/** Rutas accesibles con sesión pero sin doble factor (aal1). */
const SOLO_AAL1 = ["/doble-factor"];

export async function actualizarSesion(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(lista) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const ruta = request.nextUrl.pathname;
  const esPublica = PUBLICAS.some((p) => ruta.startsWith(p));

  const redirigir = (destino: string) => {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!user) {
    return esPublica ? response : redirigir("/ingresar");
  }

  // Doble factor obligatorio: sin aal2 solo se puede configurar o validar el segundo factor.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const tieneAal2 = aal?.currentLevel === "aal2";
  const enSoloAal1 = SOLO_AAL1.some((p) => ruta.startsWith(p));

  if (!tieneAal2 && !enSoloAal1 && !ruta.startsWith("/auth")) {
    return redirigir("/doble-factor");
  }
  if (tieneAal2 && (enSoloAal1 || ruta.startsWith("/ingresar"))) {
    return redirigir("/");
  }
  return response;
}
