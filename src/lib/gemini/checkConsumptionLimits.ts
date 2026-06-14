import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export interface LimitContext {
  userId: string;
  courseId: string | null;
  activityId: string | null;
}

export interface LimitCheck {
  allowed: boolean;
  reason?: string;
  scope?: "usuario" | "curso" | "actividad";
}

type Period = "diario" | "mensual" | "total";

/** Inicio del periodo para contar llamadas previas exitosas. */
function periodStart(period: Period): string | null {
  const now = new Date();
  if (period === "diario") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  }
  if (period === "mensual") {
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  }
  return null; // total: sin corte temporal
}

/**
 * Valida los límites aplicables ANTES de llamar a Gemini (sección 28).
 * Para cada alcance se busca el límite específico (scope_id = objetivo) o,
 * en su defecto, el límite por defecto (scope_id null). Si alguno se supera,
 * se bloquea y se indica el alcance.
 */
export async function checkConsumptionLimits(
  ctx: LimitContext,
): Promise<LimitCheck> {
  const admin = createAdminClient();

  const scopes: Array<{ scope: "usuario" | "curso" | "actividad"; id: string | null; column: string }> = [
    { scope: "usuario", id: ctx.userId, column: "user_id" },
    { scope: "curso", id: ctx.courseId, column: "course_id" },
    { scope: "actividad", id: ctx.activityId, column: "activity_id" },
  ];

  for (const { scope, id, column } of scopes) {
    if (!id) continue;

    // Límite específico o por defecto (scope_id null), el menor manda.
    const { data: limits } = await admin
      .from("consumption_limits")
      .select("period, max_calls, scope_id")
      .eq("scope", scope)
      .eq("is_active", true)
      .or(`scope_id.eq.${id},scope_id.is.null`);

    for (const limit of limits ?? []) {
      const period = limit.period as Period;
      const start = periodStart(period);

      let query = admin
        .from("llm_usage_logs")
        .select("*", { count: "exact", head: true })
        .eq("call_status", "exitosa")
        .eq(column, id);
      if (start) query = query.gte("created_at", start);

      const { count } = await query;
      if ((count ?? 0) >= Number(limit.max_calls)) {
        return {
          allowed: false,
          scope,
          reason: `Se alcanzó el límite de consumo (${limit.max_calls} llamadas, periodo ${period}) por ${scope}.`,
        };
      }
    }
  }

  return { allowed: true };
}
