"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import {
  loginSchema,
  recoverSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";
import { ROLE_HOME } from "@/config/constants";
import type { UserRole, UserStatus } from "@/types/domain";

export interface ActionResult {
  error?: string;
  success?: string;
}

/**
 * Inicio de sesión.
 * Reglas: solo usuarios existentes (no hay registro libre); los usuarios
 * inactivos no entran; el destino depende del rol.
 */
export async function login(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Correo o contraseña incorrectos. Verifica tus datos." };
  }

  // Perfil propio (la política RLS "perfil propio: leer" lo permite).
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .maybeSingle<{ role: UserRole; status: UserStatus }>();

  if (!profile) {
    await supabase.auth.signOut();
    return {
      error:
        "Tu cuenta no tiene un perfil asignado. Contacta al administrador.",
    };
  }

  if (profile.status !== "activo") {
    await supabase.auth.signOut();
    redirect("/acceso-denegado?motivo=inactivo");
  }

  await logAudit({ actorId: data.user.id, action: "inicio_sesion" });

  redirect(ROLE_HOME[profile.role]);
}

/** Cierre de sesión. */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Solicitud de recuperación de contraseña.
 * Respuesta idéntica exista o no el correo (no revelar cuentas).
 */
export async function requestPasswordReset(
  input: unknown,
): Promise<ActionResult> {
  const parsed = recoverSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/restablecer`,
  });

  return {
    success:
      "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
  };
}

/** Restablecimiento de contraseña (requiere la sesión del enlace de recuperación). */
export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error:
        "El enlace de recuperación expiró o no es válido. Solicita uno nuevo.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: "No se pudo actualizar la contraseña. Intenta de nuevo." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle<{ role: UserRole; status: UserStatus }>();

  if (!profile || profile.status !== "activo") {
    await supabase.auth.signOut();
    redirect("/acceso-denegado?motivo=inactivo");
  }

  redirect(ROLE_HOME[profile.role]);
}
