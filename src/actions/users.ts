"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { userCreateSchema, userUpdateSchema } from "@/lib/validations/admin";
import type { ActionResult } from "@/actions/auth";

/** Reemplaza las asignaciones de cursos (profesor) o grupos (estudiante). */
async function syncAssignments(
  userId: string,
  role: string,
  courseIds: string[],
  groupIds: string[],
  actorId: string,
) {
  const supabase = await createClient(); // RLS: políticas de admin

  await supabase.from("course_teachers").delete().eq("teacher_id", userId);
  await supabase.from("group_students").delete().eq("student_id", userId);

  if (role === "profesor" && courseIds.length > 0) {
    await supabase.from("course_teachers").insert(
      courseIds.map((course_id) => ({
        course_id,
        teacher_id: userId,
        created_by: actorId,
      })),
    );
  }
  if (role === "estudiante" && groupIds.length > 0) {
    await supabase.from("group_students").insert(
      groupIds.map((group_id) => ({
        group_id,
        student_id: userId,
        created_by: actorId,
      })),
    );
  }
}

/** Alta de usuario: solo el administrador (no existe registro libre). */
export async function createUser(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = userCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const data = parsed.data;

  // 1) Cuenta de autenticación vía Admin API (correo confirmado de entrada).
  const admin = createAdminClient();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: data.email,
    password: data.password,
    email_confirm: true,
    user_metadata: { full_name: data.full_name },
  });

  if (authError || !created.user) {
    if (authError?.message?.toLowerCase().includes("already")) {
      return { error: "Ya existe un usuario con ese correo." };
    }
    return { error: "No se pudo crear la cuenta. Intenta de nuevo." };
  }

  // 2) Perfil (admin client: el trigger de FK exige fila en auth.users ya creada).
  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    full_name: data.full_name,
    email: data.email,
    role: data.role,
    institutional_code: data.institutional_code || null,
    status: data.status,
    created_by: session.userId,
  });

  if (profileError) {
    // Revertir la cuenta para no dejar usuarios huérfanos sin perfil.
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "No se pudo crear el perfil. Intenta de nuevo." };
  }

  // 3) Asignaciones según rol.
  await syncAssignments(
    created.user.id,
    data.role,
    data.course_ids,
    data.group_ids,
    session.userId,
  );

  await logAudit({
    actorId: session.userId,
    action: "usuario_creado",
    entityType: "profiles",
    entityId: created.user.id,
    details: { role: data.role },
  });

  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

/** Edición de usuario (el correo es inmutable; se gestiona en Auth). */
export async function updateUser(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = userUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const data = parsed.data;

  // Un administrador no puede inactivarse ni quitarse el rol a sí mismo.
  if (data.id === session.userId) {
    if (data.status !== "activo" || data.role !== "admin") {
      return {
        error:
          "No puedes inactivar tu propia cuenta ni cambiar tu propio rol.",
      };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: data.full_name,
      role: data.role,
      institutional_code: data.institutional_code || null,
      status: data.status,
      updated_by: session.userId,
    })
    .eq("id", data.id);

  if (error) {
    return { error: "No se pudo guardar el usuario. Intenta de nuevo." };
  }

  await syncAssignments(
    data.id,
    data.role,
    data.course_ids,
    data.group_ids,
    session.userId,
  );

  await logAudit({
    actorId: session.userId,
    action: "usuario_editado",
    entityType: "profiles",
    entityId: data.id,
  });

  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

/** Activar/inactivar desde el listado. */
export async function toggleUserStatus(userId: string): Promise<void> {
  const session = await requireRole("admin");
  if (userId === session.userId) return; // no auto-inactivarse

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", userId)
    .maybeSingle<{ status: "activo" | "inactivo" }>();
  if (!profile) return;

  await supabase
    .from("profiles")
    .update({
      status: profile.status === "activo" ? "inactivo" : "activo",
      updated_by: session.userId,
    })
    .eq("id", userId);

  await logAudit({
    actorId: session.userId,
    action: "usuario_editado",
    entityType: "profiles",
    entityId: userId,
    details: { toggle: "status" },
  });

  revalidatePath("/admin/usuarios");
}
