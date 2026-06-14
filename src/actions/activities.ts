"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionProfile, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { notifyUsers, studentsOfActivity } from "@/lib/notifications";
import { activitySchema, weightsSchema } from "@/lib/validations/teacher";
import type { ActionResult } from "@/actions/auth";

async function requireTeacherOrAdmin() {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo" || session.profile.role === "estudiante") {
    return requireRole("profesor");
  }
  return session;
}

function toIso(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Crea la actividad con sus casos, grupos y pesos iniciales de rúbrica. */
export async function createActivity(input: unknown): Promise<ActionResult> {
  const session = await requireTeacherOrAdmin();

  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  // Rúbrica aplicable: la del nivel de formación del curso.
  const { data: course } = await supabase
    .from("courses")
    .select("formation_level")
    .eq("id", data.course_id)
    .maybeSingle<{ formation_level: string }>();

  if (!course) return { error: "No tienes acceso a ese curso." };

  const { data: rubric } = await supabase
    .from("rubric_templates")
    .select("id")
    .eq("formation_level", course.formation_level)
    .eq("is_active", true)
    .maybeSingle<{ id: string }>();

  const { data: activity, error } = await supabase
    .from("activities")
    .insert({
      course_id: data.course_id,
      name: data.name,
      description: data.description || null,
      rubric_template_id: rubric?.id ?? null,
      opens_at: toIso(data.opens_at),
      closes_at: toIso(data.closes_at),
      time_limit_minutes: data.time_limit_minutes || null,
      allow_late_submissions: data.allow_late_submissions,
      results_visibility: data.results_visibility,
      status: "borrador",
      created_by: session.userId,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !activity) {
    return { error: "No se pudo crear la actividad. Verifica los datos." };
  }

  // Casos asignados (versiones concretas e inmutables).
  await supabase.from("activity_cases").insert(
    data.case_version_ids.map((case_version_id, i) => ({
      activity_id: activity.id,
      case_version_id,
      case_order: i + 1,
    })),
  );

  // Grupos destino.
  await supabase.from("activity_groups").insert(
    data.group_ids.map((group_id) => ({ activity_id: activity.id, group_id })),
  );

  // Pesos iniciales: iguales (default_weight) para todas las dimensiones activas.
  if (rubric?.id) {
    const { data: dims } = await supabase
      .from("rubric_dimensions")
      .select("id, default_weight")
      .eq("rubric_template_id", rubric.id)
      .eq("is_active", true);

    if (dims && dims.length > 0) {
      await supabase.from("activity_rubric_weights").insert(
        dims.map((d) => ({
          activity_id: activity.id,
          dimension_id: d.id as string,
          weight: Number(d.default_weight),
        })),
      );
    }
  }

  await logAudit({
    actorId: session.userId,
    action: "actividad_creada",
    entityType: "activities",
    entityId: activity.id,
  });

  revalidatePath("/profesor/actividades");
  redirect(`/profesor/actividades/${activity.id}`);
}

/** Guarda los pesos por dimensión configurados por el profesor. */
export async function saveActivityWeights(input: unknown): Promise<ActionResult> {
  await requireTeacherOrAdmin();

  const parsed = weightsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  for (const item of parsed.data.weights) {
    const { error } = await supabase.from("activity_rubric_weights").upsert(
      {
        activity_id: parsed.data.activity_id,
        dimension_id: item.dimension_id,
        weight: item.weight,
      },
      { onConflict: "activity_id,dimension_id" },
    );
    if (error) return { error: "No se pudieron guardar los pesos." };
  }

  revalidatePath(`/profesor/actividades/${parsed.data.activity_id}`);
  return { success: "Pesos guardados." };
}

type ActivityStatus = "borrador" | "programada" | "abierta" | "cerrada" | "archivada";

const ALLOWED: Record<ActivityStatus, ActivityStatus[]> = {
  borrador: ["programada", "abierta"],
  programada: ["abierta", "borrador"],
  abierta: ["cerrada"],
  cerrada: ["archivada", "abierta"],
  archivada: [],
};

/** Transición de estado con efectos: notificación al abrir, auditoría al cerrar. */
export async function setActivityStatus(
  activityId: string,
  next: ActivityStatus,
): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: activity } = await supabase
    .from("activities")
    .select("status, name, opens_at, closes_at")
    .eq("id", activityId)
    .maybeSingle<{
      status: ActivityStatus;
      name: string;
      opens_at: string | null;
      closes_at: string | null;
    }>();

  if (!activity) redirect("/profesor/actividades");
  if (!ALLOWED[activity.status].includes(next)) {
    redirect(`/profesor/actividades/${activityId}`);
  }
  if (next === "programada" && !activity.opens_at) {
    redirect(`/profesor/actividades/${activityId}?error=fechas`);
  }

  const { error } = await supabase
    .from("activities")
    .update({ status: next, updated_by: session.userId })
    .eq("id", activityId);

  if (error) redirect(`/profesor/actividades/${activityId}?error=estado`);

  if (next === "abierta") {
    const students = await studentsOfActivity(activityId);
    await notifyUsers(
      students,
      "actividad_asignada",
      "Nueva actividad asignada",
      `Se te asignó la actividad "${activity.name}".`,
      `/estudiante/actividades/${activityId}`,
    );
    await logAudit({
      actorId: session.userId,
      action: "actividad_asignada",
      entityType: "activities",
      entityId: activityId,
    });
  }

  if (next === "cerrada") {
    await logAudit({
      actorId: session.userId,
      action: "actividad_cerrada",
      entityType: "activities",
      entityId: activityId,
      details: { manual: true },
    });
  }

  revalidatePath(`/profesor/actividades/${activityId}`);
  revalidatePath("/profesor/actividades");
}
