import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGES } from "@/config/stages";

export type ExportKind =
  | "calificaciones_estudiante"
  | "calificaciones_dimension"
  | "respuestas_completas"
  | "retroalimentacion_ia"
  | "actividades_completadas"
  | "estadisticas_grupo"
  | "datos_anonimizados";

const titleByKey = new Map(STAGES.map((s) => [s.key, s.title]));

/** Construye las filas del dataset solicitado para una actividad (RLS aplica). */
export async function buildDataset(
  kind: ExportKind,
  activityId: string,
): Promise<Array<Record<string, unknown>>> {
  const supabase = await createClient();

  // Anonimizado: usa la vista del servidor (sin identificadores directos).
  if (kind === "datos_anonimizados") {
    const admin = createAdminClient();
    const { data } = await admin
      .from("v_anonymized_research_data")
      .select("*");
    return (data ?? []) as Array<Record<string, unknown>>;
  }

  // Entregas de la actividad con todo el contexto necesario.
  const { data: submissions } = await supabase
    .from("submissions")
    .select(
      `id, status, submitted_at, time_spent_seconds,
       student:profiles!submissions_student_id_fkey(full_name, email, institutional_code),
       activity_case:activity_cases!inner(activity_id, version:clinical_case_versions(title, difficulty, case_type)),
       final:final_evaluations(final_percentage, final_score, global_level),
       responses:stage_responses(response_text, status, stage:case_stages(stage_order, stage_key),
         evaluation:stage_evaluations(score, level, dimension_scores, formative_feedback, safety_flags))`,
    )
    .eq("activity_case.activity_id", activityId);

  const subs = submissions ?? [];

  const studentOf = (s: (typeof subs)[number]) =>
    s.student as unknown as { full_name: string; email: string; institutional_code: string | null } | null;
  const caseOf = (s: (typeof subs)[number]) =>
    (s.activity_case as unknown as { version: { title: string; difficulty: string; case_type: string } | null } | null)?.version;
  const finalOf = (s: (typeof subs)[number]) =>
    (s.final as Array<{ final_percentage: number; final_score: number; global_level: string }>)?.[0];

  if (kind === "calificaciones_estudiante" || kind === "actividades_completadas") {
    return subs.map((s) => {
      const f = finalOf(s);
      return {
        estudiante: studentOf(s)?.full_name ?? "",
        codigo: studentOf(s)?.institutional_code ?? "",
        caso: caseOf(s)?.title ?? "",
        estado: s.status,
        porcentaje: f ? Math.round(f.final_percentage) : "",
        puntaje: f?.final_score ?? "",
        nivel: f?.global_level ?? "",
        enviado: s.submitted_at ?? "",
        tiempo_segundos: s.time_spent_seconds ?? "",
      };
    });
  }

  if (kind === "calificaciones_dimension") {
    const rows: Array<Record<string, unknown>> = [];
    for (const s of subs) {
      const responses = (s.responses ?? []) as Array<{
        evaluation: { dimension_scores: Array<{ dimension_name: string; score: number; level: string }> } | null;
      }>;
      const dimAgg = new Map<string, { scores: number[]; level: string }>();
      for (const r of responses) {
        for (const d of r.evaluation?.dimension_scores ?? []) {
          const e = dimAgg.get(d.dimension_name) ?? { scores: [], level: d.level };
          e.scores.push(Number(d.score));
          dimAgg.set(d.dimension_name, e);
        }
      }
      for (const [name, agg] of dimAgg) {
        rows.push({
          estudiante: studentOf(s)?.full_name ?? "",
          caso: caseOf(s)?.title ?? "",
          dimension: name,
          promedio: Number((agg.scores.reduce((a, b) => a + b, 0) / agg.scores.length).toFixed(2)),
          evaluaciones: agg.scores.length,
        });
      }
    }
    return rows;
  }

  if (kind === "respuestas_completas") {
    const rows: Array<Record<string, unknown>> = [];
    for (const s of subs) {
      const responses = (s.responses ?? []) as Array<{
        response_text: string | null;
        status: string;
        stage: { stage_order: number; stage_key: string } | null;
      }>;
      for (const r of responses.sort(
        (a, b) => (a.stage?.stage_order ?? 0) - (b.stage?.stage_order ?? 0),
      )) {
        rows.push({
          estudiante: studentOf(s)?.full_name ?? "",
          caso: caseOf(s)?.title ?? "",
          etapa: r.stage?.stage_order ?? "",
          etapa_titulo: titleByKey.get(r.stage?.stage_key ?? "") ?? "",
          estado: r.status,
          respuesta: r.response_text ?? "",
        });
      }
    }
    return rows;
  }

  if (kind === "retroalimentacion_ia") {
    const rows: Array<Record<string, unknown>> = [];
    for (const s of subs) {
      const responses = (s.responses ?? []) as Array<{
        stage: { stage_order: number; stage_key: string } | null;
        evaluation: {
          score: number; level: string; formative_feedback: string | null;
          safety_flags: string[];
        } | null;
      }>;
      for (const r of responses) {
        if (!r.evaluation) continue;
        rows.push({
          estudiante: studentOf(s)?.full_name ?? "",
          caso: caseOf(s)?.title ?? "",
          etapa: r.stage?.stage_order ?? "",
          etapa_titulo: titleByKey.get(r.stage?.stage_key ?? "") ?? "",
          puntaje: r.evaluation.score,
          nivel: r.evaluation.level,
          retroalimentacion: r.evaluation.formative_feedback ?? "",
          banderas_seguridad: (r.evaluation.safety_flags ?? []).join(" | "),
        });
      }
    }
    return rows;
  }

  if (kind === "estadisticas_grupo") {
    // Resumen por caso: promedio, evaluadas, banderas.
    const byCase = new Map<string, { percentages: number[]; total: number; flags: number }>();
    for (const s of subs) {
      const title = caseOf(s)?.title ?? "—";
      const e = byCase.get(title) ?? { percentages: [], total: 0, flags: 0 };
      e.total++;
      const f = finalOf(s);
      if (f) e.percentages.push(Number(f.final_percentage));
      const responses = (s.responses ?? []) as Array<{ evaluation: { safety_flags: string[] } | null }>;
      if (responses.some((r) => (r.evaluation?.safety_flags ?? []).length > 0)) e.flags++;
      byCase.set(title, e);
    }
    return Array.from(byCase.entries()).map(([caso, e]) => ({
      caso,
      entregas: e.total,
      evaluadas: e.percentages.length,
      promedio_porcentaje:
        e.percentages.length > 0
          ? Math.round(e.percentages.reduce((a, b) => a + b, 0) / e.percentages.length)
          : "",
      con_bandera_seguridad: e.flags,
    }));
  }

  return [];
}

export const KIND_LABEL: Record<ExportKind, string> = {
  calificaciones_estudiante: "Calificaciones por estudiante",
  calificaciones_dimension: "Calificaciones por dimensión",
  respuestas_completas: "Respuestas completas",
  retroalimentacion_ia: "Retroalimentación de IA",
  actividades_completadas: "Actividades completadas",
  estadisticas_grupo: "Estadísticas por grupo",
  datos_anonimizados: "Datos anonimizados (investigación)",
};
