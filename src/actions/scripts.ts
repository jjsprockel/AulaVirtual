"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import {
  scriptDraftSchema,
  scriptPublishSchema,
} from "@/lib/validations/teacher";
import type { ActionResult } from "@/actions/auth";

/** Profesor o administrador (ambos pueden gestionar la biblioteca). */
async function requireTeacherOrAdmin() {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo") {
    return requireRole("profesor"); // redirige a login/acceso-denegado
  }
  if (session.profile.role === "estudiante") {
    return requireRole("profesor"); // redirige a acceso-denegado
  }
  return session;
}

/**
 * Crea un illness script vacío (cabecera + versión 1 en borrador) y
 * redirige al asistente. El asistente siempre edita una versión existente.
 */
export async function createScript(): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: head, error } = await supabase
    .from("illness_scripts")
    .insert({ status: "borrador", current_version: 1, created_by: session.userId })
    .select("id")
    .single<{ id: string }>();

  if (error || !head) redirect("/profesor/illness-scripts?error=crear");

  const { error: versionError } = await supabase
    .from("illness_script_versions")
    .insert({
      illness_script_id: head.id,
      version: 1,
      name: "",
      formation_level: "semiologia",
      is_published: false,
      created_by: session.userId,
    });

  if (versionError) redirect("/profesor/illness-scripts?error=crear");

  await logAudit({
    actorId: session.userId,
    action: "illness_script_creado",
    entityType: "illness_scripts",
    entityId: head.id,
  });

  redirect(`/profesor/illness-scripts/${head.id}/editar`);
}

/**
 * c17 — Versionado: garantiza que exista una versión en borrador editable.
 * Si el script está publicado y no hay borrador, clona la última versión
 * publicada como versión nueva. Nunca se sobrescribe una versión publicada.
 */
export async function ensureScriptDraft(scriptId: string): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: draft } = await supabase
    .from("illness_script_versions")
    .select("id")
    .eq("illness_script_id", scriptId)
    .eq("is_published", false)
    .maybeSingle();

  if (!draft) {
    const { data: latest } = await supabase
      .from("illness_script_versions")
      .select("*")
      .eq("illness_script_id", scriptId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle<Record<string, unknown>>();

    if (!latest) redirect("/profesor/illness-scripts");

    const {
      id: _id,
      version,
      created_at: _ca,
      ...content
    } = latest as { id: string; version: number; created_at: string };

    const { error } = await supabase.from("illness_script_versions").insert({
      ...content,
      version: Number(version) + 1,
      is_published: false,
      created_by: session.userId,
    });

    if (error) redirect(`/profesor/illness-scripts/${scriptId}?error=version`);

    await logAudit({
      actorId: session.userId,
      action: "illness_script_editado",
      entityType: "illness_scripts",
      entityId: scriptId,
      details: { nueva_version: Number(version) + 1 },
    });
  }

  redirect(`/profesor/illness-scripts/${scriptId}/editar`);
}

/** Guarda el borrador del asistente (todos los campos opcionales). */
export async function saveScriptDraft(
  scriptId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await requireTeacherOrAdmin();

  const parsed = scriptDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("illness_script_versions")
    .update(parsed.data)
    .eq("illness_script_id", scriptId)
    .eq("is_published", false);

  if (error) return { error: "No se pudo guardar el borrador." };

  // La RLS solo permite editar borradores propios; si nada cambió, avisar.
  revalidatePath(`/profesor/illness-scripts/${scriptId}/editar`);
  void session;
  return { success: "Borrador guardado." };
}

/** Publica el script: exige todos los campos obligatorios (sección 8). */
export async function publishScript(
  scriptId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await requireTeacherOrAdmin();

  const parsed = scriptPublishSchema.safeParse(input);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.message);
    return {
      error: `Para publicar faltan campos obligatorios: ${missing[0]}${
        missing.length > 1 ? ` (y ${missing.length - 1} más).` : ""
      }`,
    };
  }

  const supabase = await createClient();

  // 1) Actualizar y publicar la versión en borrador.
  const { data: published, error } = await supabase
    .from("illness_script_versions")
    .update({ ...parsed.data, is_published: true })
    .eq("illness_script_id", scriptId)
    .eq("is_published", false)
    .select("version")
    .maybeSingle<{ version: number }>();

  if (error || !published) {
    return { error: "No hay una versión en borrador para publicar." };
  }

  // 2) Actualizar la cabecera.
  await supabase
    .from("illness_scripts")
    .update({
      status: "publicado",
      current_version: published.version,
      updated_by: session.userId,
    })
    .eq("id", scriptId);

  await logAudit({
    actorId: session.userId,
    action: "illness_script_publicado",
    entityType: "illness_scripts",
    entityId: scriptId,
    details: { version: published.version },
  });

  revalidatePath("/profesor/illness-scripts");
  redirect(`/profesor/illness-scripts/${scriptId}`);
}
