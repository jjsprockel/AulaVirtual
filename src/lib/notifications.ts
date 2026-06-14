import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type NotificationType =
  | "actividad_asignada"
  | "actividad_por_cerrar"
  | "actividad_evaluada"
  | "curso_asignado"
  | "bajo_desempeno"
  | "bandera_seguridad"
  | "evaluacion_pendiente";

/** Crea notificaciones internas para varios usuarios. Nunca rompe el flujo. */
export async function notifyUsers(
  userIds: string[],
  type: NotificationType,
  title: string,
  body: string,
  linkPath?: string,
): Promise<void> {
  if (userIds.length === 0) return;
  try {
    const admin = createAdminClient();
    await admin.from("notifications").insert(
      userIds.map((user_id) => ({
        user_id,
        type,
        title,
        body,
        link_path: linkPath ?? null,
      })),
    );
  } catch (error) {
    console.error("[notifications] no se pudieron crear:", error);
  }
}

/** IDs de los estudiantes de los grupos de una actividad. */
export async function studentsOfActivity(activityId: string): Promise<string[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("activity_groups")
    .select("group:groups(students:group_students(student_id))")
    .eq("activity_id", activityId);

  const ids = new Set<string>();
  for (const row of data ?? []) {
    const group = row.group as unknown as
      | { students: Array<{ student_id: string }> }
      | null;
    for (const s of group?.students ?? []) ids.add(s.student_id);
  }
  return Array.from(ids);
}
