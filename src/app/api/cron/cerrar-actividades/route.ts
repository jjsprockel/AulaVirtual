import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { notifyUsers, studentsOfActivity } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/**
 * Invocado por Vercel Cron (ver vercel.json). Tres tareas:
 *  1. Abrir actividades programadas cuya fecha de apertura llegó (+ notificar).
 *  2. Cerrar actividades abiertas cuya fecha de cierre pasó (+ auditar).
 *  3. Avisar "actividad próxima a cerrar" según el umbral configurado.
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const summary = { abiertas: 0, cerradas: 0, avisos: 0 };

  // 1) Abrir programadas.
  const { data: toOpen } = await admin
    .from("activities")
    .select("id, name")
    .eq("status", "programada")
    .lte("opens_at", now);

  for (const activity of toOpen ?? []) {
    await admin.from("activities").update({ status: "abierta" }).eq("id", activity.id);
    const students = await studentsOfActivity(activity.id as string);
    await notifyUsers(
      students,
      "actividad_asignada",
      "Nueva actividad asignada",
      `Se abrió la actividad "${activity.name}".`,
      `/estudiante/actividades/${activity.id}`,
    );
    await logAudit({
      actorId: null,
      action: "actividad_asignada",
      entityType: "activities",
      entityId: activity.id as string,
      details: { automatica: true },
    });
    summary.abiertas++;
  }

  // 2) Cerrar vencidas.
  const { data: toClose } = await admin
    .from("activities")
    .select("id, name")
    .eq("status", "abierta")
    .not("closes_at", "is", null)
    .lte("closes_at", now);

  for (const activity of toClose ?? []) {
    await admin.from("activities").update({ status: "cerrada" }).eq("id", activity.id);
    await logAudit({
      actorId: null,
      action: "actividad_cerrada",
      entityType: "activities",
      entityId: activity.id as string,
      details: { manual: false },
    });
    summary.cerradas++;
  }

  // 3) Aviso de cierre próximo (sin duplicar notificaciones).
  const { data: setting } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "activity_closing_warning_hours")
    .maybeSingle<{ value: unknown }>();
  const hours = Number(setting?.value) || 24;
  const horizon = new Date(Date.now() + hours * 3_600_000).toISOString();

  const { data: closingSoon } = await admin
    .from("activities")
    .select("id, name, closes_at")
    .eq("status", "abierta")
    .not("closes_at", "is", null)
    .gt("closes_at", now)
    .lte("closes_at", horizon);

  for (const activity of closingSoon ?? []) {
    const link = `/estudiante/actividades/${activity.id}`;
    const students = await studentsOfActivity(activity.id as string);
    if (students.length === 0) continue;

    const { data: existing } = await admin
      .from("notifications")
      .select("user_id")
      .eq("type", "actividad_por_cerrar")
      .eq("link_path", link);

    const already = new Set((existing ?? []).map((n) => n.user_id as string));
    const pending = students.filter((s) => !already.has(s));

    await notifyUsers(
      pending,
      "actividad_por_cerrar",
      "Actividad próxima a cerrar",
      `La actividad "${activity.name}" cierra pronto.`,
      link,
    );
    summary.avisos += pending.length;
  }

  return NextResponse.json({ ok: true, ...summary });
}
