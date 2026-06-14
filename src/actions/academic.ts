"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { notifyUsers } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import {
  assignStudentSchema,
  assignTeacherSchema,
  courseSchema,
  groupSchema,
  institutionSchema,
  programSchema,
} from "@/lib/validations/admin";
import type { ActionResult } from "@/actions/auth";

// ----------------------------------------------------------------
// Helper genérico de creación/edición para entidades académicas.
// RLS: las políticas "admin ..." de cada tabla autorizan la operación.
// ----------------------------------------------------------------

type Parsed = Record<string, unknown>;

async function saveEntity(
  table: string,
  listPath: string,
  values: Parsed,
  id?: string,
): Promise<ActionResult> {
  const session = await requireRole("admin");
  const supabase = await createClient();

  const { error } = id
    ? await supabase
        .from(table)
        .update({ ...values, updated_by: session.userId })
        .eq("id", id)
    : await supabase
        .from(table)
        .insert({ ...values, created_by: session.userId });

  if (error) {
    return { error: "No se pudo guardar. Verifica los datos e intenta de nuevo." };
  }

  revalidatePath(listPath);
  redirect(listPath);
}

// ---------------- Instituciones ----------------

export async function saveInstitution(
  input: unknown,
  id?: string,
): Promise<ActionResult> {
  const parsed = institutionSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  return saveEntity(
    "institutions",
    "/admin/instituciones",
    { name: parsed.data.name, short_name: parsed.data.short_name || null },
    id,
  );
}

// ---------------- Programas ----------------

export async function saveProgram(
  input: unknown,
  id?: string,
): Promise<ActionResult> {
  const parsed = programSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  return saveEntity("programs", "/admin/programas", parsed.data, id);
}

// ---------------- Cursos ----------------

export async function saveCourse(
  input: unknown,
  id?: string,
): Promise<ActionResult> {
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  return saveEntity("courses", "/admin/cursos", parsed.data, id);
}

// ---------------- Grupos ----------------

export async function saveGroup(
  input: unknown,
  id?: string,
): Promise<ActionResult> {
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  return saveEntity("groups", "/admin/grupos", parsed.data, id);
}

// ----------------------------------------------------------------
// Asignaciones profesor ↔ curso y estudiante ↔ grupo
// ----------------------------------------------------------------

export async function assignTeacherToCourse(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireRole("admin");
  const parsed = assignTeacherSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  const supabase = await createClient();
  const { error } = await supabase.from("course_teachers").insert({
    ...parsed.data,
    created_by: session.userId,
  });

  if (error) {
    if (error.code === "23505")
      return { error: "Ese profesor ya está asignado a ese curso." };
    return { error: "No se pudo asignar. Intenta de nuevo." };
  }

  // Notificar al profesor y registrar en auditoría.
  const { data: course } = await supabase
    .from("courses")
    .select("name")
    .eq("id", parsed.data.course_id)
    .maybeSingle<{ name: string }>();
  await notifyUsers(
    [parsed.data.teacher_id],
    "curso_asignado",
    "Nuevo curso asignado",
    `Se te asignó el curso "${course?.name ?? ""}".`,
    "/profesor/cursos",
  );
  await logAudit({
    actorId: session.userId,
    action: "usuario_editado",
    entityType: "course_teachers",
    details: { course_id: parsed.data.course_id, teacher_id: parsed.data.teacher_id },
  });

  revalidatePath("/admin/asignaciones");
  return { success: "Profesor asignado al curso." };
}

export async function removeTeacherFromCourse(id: string): Promise<void> {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("course_teachers").delete().eq("id", id);
  revalidatePath("/admin/asignaciones");
}

export async function assignStudentToGroup(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireRole("admin");
  const parsed = assignStudentSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  const supabase = await createClient();
  const { error } = await supabase.from("group_students").insert({
    ...parsed.data,
    created_by: session.userId,
  });

  if (error) {
    if (error.code === "23505")
      return { error: "Ese estudiante ya pertenece a ese grupo." };
    return { error: "No se pudo asignar. Intenta de nuevo." };
  }

  revalidatePath("/admin/asignaciones");
  return { success: "Estudiante asignado al grupo." };
}

export async function removeStudentFromGroup(id: string): Promise<void> {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("group_students").delete().eq("id", id);
  revalidatePath("/admin/asignaciones");
}
