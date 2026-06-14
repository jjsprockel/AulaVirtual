"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import {
  geminiKeySchema,
  limitCreateSchema,
  systemSettingsSchema,
} from "@/lib/validations/admin";
import type { ActionResult } from "@/actions/auth";

/** Parámetros generales del sistema (umbral de bajo desempeño, avisos, reintentos). */
export async function saveSystemSettings(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = systemSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const entries = Object.entries(parsed.data);

  for (const [key, value] of entries) {
    const { error } = await supabase.from("system_settings").upsert(
      { key, value, updated_by: session.userId },
      { onConflict: "key" },
    );
    if (error) return { error: "No se pudo guardar la configuración." };
  }

  await logAudit({
    actorId: session.userId,
    action: "configuracion_cambiada",
    entityType: "system_settings",
    details: { keys: entries.map(([k]) => k) }, // nunca valores sensibles
  });

  revalidatePath("/admin/configuracion");
  return { success: "Configuración guardada." };
}

/**
 * Guarda la clave de Gemini en system_settings como respaldo de la variable
 * de entorno. La clave NUNCA vuelve al cliente: la página solo muestra si
 * está configurada. En auditoría jamás se registra el valor.
 */
export async function saveGeminiKey(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = geminiKeySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Clave inválida." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("system_settings").upsert(
    {
      key: "gemini_api_key",
      value: parsed.data.api_key,
      description: "Clave de la API de Gemini (respaldo de GEMINI_API_KEY).",
      updated_by: session.userId,
    },
    { onConflict: "key" },
  );

  if (error) return { error: "No se pudo guardar la clave." };

  await logAudit({
    actorId: session.userId,
    action: "configuracion_cambiada",
    entityType: "system_settings",
    details: { keys: ["gemini_api_key"] },
  });

  revalidatePath("/admin/configuracion");
  return { success: "Clave de Gemini guardada." };
}

/** Crea un límite de consumo (por usuario, curso o actividad; con o sin objetivo). */
export async function createLimit(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = limitCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("consumption_limits").insert({
    ...parsed.data,
    created_by: session.userId,
  });

  if (error) {
    if (error.code === "23505")
      return { error: "Ya existe un límite con ese alcance y periodo." };
    return { error: "No se pudo crear el límite." };
  }

  await logAudit({
    actorId: session.userId,
    action: "configuracion_cambiada",
    entityType: "consumption_limits",
    details: { scope: parsed.data.scope, period: parsed.data.period },
  });

  revalidatePath("/admin/configuracion");
  return { success: "Límite creado." };
}

export async function toggleLimit(id: string): Promise<void> {
  const session = await requireRole("admin");
  const supabase = await createClient();

  const { data } = await supabase
    .from("consumption_limits")
    .select("is_active")
    .eq("id", id)
    .maybeSingle<{ is_active: boolean }>();
  if (!data) return;

  await supabase
    .from("consumption_limits")
    .update({ is_active: !data.is_active, updated_by: session.userId })
    .eq("id", id);

  revalidatePath("/admin/configuracion");
}

export async function deleteLimit(id: string): Promise<void> {
  const session = await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("consumption_limits").delete().eq("id", id);

  await logAudit({
    actorId: session.userId,
    action: "configuracion_cambiada",
    entityType: "consumption_limits",
    entityId: id,
    details: { deleted: true },
  });

  revalidatePath("/admin/configuracion");
}
