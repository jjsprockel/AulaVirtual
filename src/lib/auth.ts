import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/domain";

export interface SessionProfile {
  userId: string;
  profile: Profile;
}

/** Devuelve el perfil del usuario autenticado o null (sin redirigir). */
export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, institutional_code, status, is_demo")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;
  return { userId: user.id, profile: profile as Profile };
}

/** Barrera de seguridad server-side: exige sesión, estado activo y rol exacto.
 *  Se invoca en el layout de cada route group y en toda Server Action sensible. */
export async function requireRole(role: UserRole): Promise<SessionProfile> {
  const session = await getSessionProfile();

  if (!session) redirect("/login");
  if (session.profile.status !== "activo")
    redirect("/acceso-denegado?motivo=inactivo");
  if (session.profile.role !== role)
    redirect("/acceso-denegado?motivo=rol");

  return session;
}
