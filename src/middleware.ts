import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { PROTECTED_PREFIXES } from "@/config/constants";

/**
 * Barrera 1 de seguridad: refresca la sesión y exige autenticación en los
 * prefijos protegidos. La verificación de ROL y ESTADO (activo/inactivo) se
 * hace server-side en el layout de cada route group (lib/auth.requireRole),
 * y la barrera final son las políticas RLS de la base de datos.
 */
export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(({ prefix }) =>
    pathname.startsWith(prefix),
  );

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Usuario ya autenticado entrando a /login: el destino depende del rol,
  // que se resuelve en la página de login (server) para no consultar la
  // base de datos en cada request del middleware.
  return response;
}

export const config = {
  matcher: [
    /*
     * Aplica a todo excepto estáticos e imágenes.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
