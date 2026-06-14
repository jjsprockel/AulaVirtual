import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notifications";
import { callGemini, PROMPT_VERSION, resolveModel } from "@/lib/gemini/client";
import { buildFinalEvaluationPrompt } from "@/lib/gemini/prompts/buildFinalEvaluationPrompt";
import { validateFinalJson } from "@/lib/gemini/validateEvaluationJson";
import { estimateCost, logLLMUsage } from "@/lib/gemini/logLLMUsage";
import {
  computeWeightedFinal,
  type DimensionAggregate,
} from "@/lib/scoring/weighted-final";

/**
 * c30 — Genera la evaluación consolidada de una entrega:
 *  1. Agrega los puntajes por dimensión de todas las etapas evaluadas.
 *  2. Calcula de forma DETERMINISTA el puntaje final ponderado por los pesos
 *     configurados por el profesor (computeWeightedFinal).
 *  3. Pide a Gemini SOLO la síntesis cualitativa (respetando los números).
 *  4. Persiste final_evaluations y marca la entrega como 'evaluada'.
 *  5. Notifica resultado y, si procede, alerta de bajo desempeño (c32).
 *  Solo se ejecuta cuando todas las etapas con respuesta están evaluadas.
 */
export async function generateFinalEvaluation(
  submissionId: string,
): Promise<{ ok: boolean; reason?: string }> {
  const admin = createAdminClient();

  // Evitar duplicar si ya existe.
  const { data: existing } = await admin
    .from("final_evaluations")
    .select("id")
    .eq("submission_id", submissionId)
    .maybeSingle();
  if (existing) return { ok: true };

  // Contexto de la entrega.
  const { data: submission } = await admin
    .from("submissions")
    .select(
      `id, student_id,
       activity_case:activity_cases(
         activity:activities(id, course_id),
         version:clinical_case_versions(
           title, clinical_case_id, illness_script_version_id,
           expected_main_diagnosis, expected_differentials,
           expected_discriminating_findings, expected_cognitive_biases
         )
       )`,
    )
    .eq("id", submissionId)
    .maybeSingle();

  const ac = submission?.activity_case as unknown as {
    activity: { id: string; course_id: string } | null;
    version: Record<string, string | null> & { illness_script_version_id: string; clinical_case_id: string } | null;
  } | null;

  if (!submission || !ac?.activity || !ac.version) {
    return { ok: false, reason: "Contexto incompleto." };
  }

  // Respuestas y evaluaciones de las etapas.
  const { data: responses } = await admin
    .from("stage_responses")
    .select(
      "response_text, status, stage:case_stages(stage_order, stage_key, requires_response), evaluation:stage_evaluations(score, level, dimension_scores, formative_feedback)",
    )
    .eq("submission_id", submissionId);

  const rows = (responses ?? []).map((r) => {
    const stage = r.stage as unknown as {
      stage_order: number;
      stage_key: string;
      requires_response: boolean;
    } | null;
    const evaluation = r.evaluation as unknown as {
      score: number;
      level: string;
      dimension_scores: Array<{ dimension_id: string; dimension_name: string; score: number }>;
      formative_feedback: string | null;
    } | null;
    return {
      order: stage?.stage_order ?? 0,
      key: stage?.stage_key ?? "",
      requiresResponse: stage?.requires_response ?? false,
      answer: r.response_text as string | null,
      status: r.status as string,
      evaluation,
    };
  });

  // Si alguna etapa con respuesta aún no está evaluada, no generar todavía.
  const pending = rows.some((r) => r.requiresResponse && r.status !== "evaluada");
  if (pending) return { ok: false, reason: "Hay etapas pendientes de evaluación." };

  // Pesos por dimensión configurados en la actividad.
  const { data: weights } = await admin
    .from("activity_rubric_weights")
    .select("dimension_id, weight, dimension:rubric_dimensions(name)")
    .eq("activity_id", ac.activity.id);

  const weightMap = new Map(
    (weights ?? []).map((w) => [
      w.dimension_id as string,
      { weight: Number(w.weight), name: (w.dimension as { name: string } | null)?.name ?? "" },
    ]),
  );

  // Agregar puntajes por dimensión a partir de las etapas.
  const aggregates = new Map<string, DimensionAggregate>();
  for (const row of rows) {
    for (const d of row.evaluation?.dimension_scores ?? []) {
      const meta = weightMap.get(d.dimension_id);
      const entry = aggregates.get(d.dimension_id) ?? {
        dimension_id: d.dimension_id,
        dimension_name: d.dimension_name ?? meta?.name ?? "",
        weight: meta?.weight ?? 1,
        scores: [],
      };
      entry.scores.push(Number(d.score));
      aggregates.set(d.dimension_id, entry);
    }
  }

  const computed = computeWeightedFinal(Array.from(aggregates.values()));

  // Prompt de síntesis cualitativa.
  const { data: scriptVersion } = await admin
    .from("illness_script_versions")
    .select("*")
    .eq("id", ac.version.illness_script_version_id)
    .maybeSingle<Record<string, string | null>>();

  const formationLevel =
    (scriptVersion?.formation_level as "semiologia" | "medicina_interna") ?? "semiologia";

  const prompt = buildFinalEvaluationPrompt({
    formationLevel,
    caseTitle: String(ac.version.title ?? ""),
    illnessScript: scriptVersion ?? {},
    expectedReasoning: {
      mainDiagnosis: ac.version.expected_main_diagnosis ?? null,
      differentials: ac.version.expected_differentials ?? null,
      discriminatingFindings: ac.version.expected_discriminating_findings ?? null,
      cognitiveBiases: ac.version.expected_cognitive_biases ?? null,
    },
    computed,
    stages: rows
      .filter((r) => r.requiresResponse)
      .sort((a, b) => a.order - b.order)
      .map((r) => ({
        title: r.key,
        answer: r.answer ?? "",
        feedback: r.evaluation?.formative_feedback ?? null,
        level: r.evaluation?.level ?? "—",
      })),
  });

  const model = await resolveModel();

  try {
    const result = await callGemini(prompt);
    const validation = validateFinalJson(result.text);

    await logLLMUsage({
      callType: "evaluacion_final",
      callStatus: validation.ok ? "exitosa" : "error",
      model: result.model,
      promptVersion: PROMPT_VERSION,
      userId: submission.student_id as string,
      courseId: ac.activity.course_id,
      activityId: ac.activity.id,
      clinicalCaseId: ac.version.clinical_case_id,
      submissionId,
      charsSent: prompt.length,
      charsReceived: result.text.length,
      tokensInput: result.usage.promptTokens,
      tokensOutput: result.usage.outputTokens,
      estimatedCostUsd: estimateCost(result.model, result.usage.promptTokens, result.usage.outputTokens),
    });

    if (!validation.ok) return { ok: false, reason: validation.error };

    const data = validation.data;

    // Los números mandan: usamos el cálculo determinista, no el del LLM.
    await admin.from("final_evaluations").insert({
      submission_id: submissionId,
      model_used: result.model,
      prompt_version: PROMPT_VERSION,
      final_score: computed.finalScore,
      final_percentage: computed.finalPercentage,
      global_level: computed.globalLevel,
      dimension_summary: computed.dimensionSummary.map((d) => {
        const llm = data.dimension_summary.find((x) => x.dimension_id === d.dimension_id);
        return {
          dimension_id: d.dimension_id,
          dimension_name: d.dimension_name,
          weighted_score: d.weighted_score,
          level: d.level,
          summary_feedback: llm?.summary_feedback ?? "",
        };
      }),
      main_strengths: data.main_strengths,
      priority_improvement_areas: data.priority_improvement_areas,
      study_recommendations: data.study_recommendations,
      comparison_with_expected_reasoning: data.comparison_with_expected_reasoning,
      probable_cognitive_biases: data.probable_cognitive_biases,
      teacher_recommendation: data.teacher_recommendation,
      student_feedback: data.student_feedback,
      pdf_summary_text: data.pdf_summary_text,
      raw_response: data,
    });

    await admin
      .from("submissions")
      .update({ status: "evaluada" })
      .eq("id", submissionId);

    await logAudit({
      actorId: null,
      action: "evaluacion_ia",
      entityType: "final_evaluations",
      entityId: submissionId,
      details: { final_percentage: computed.finalPercentage, level: computed.globalLevel },
    });

    // Notificar al estudiante.
    await notifyUsers(
      [submission.student_id as string],
      "actividad_evaluada",
      "Caso evaluado",
      `Tu caso obtuvo ${Math.round(computed.finalPercentage)}% (${computed.globalLevel}).`,
      `/estudiante/resultado/${submissionId}`,
    );

    // c32 — Alerta de bajo desempeño según umbral configurable.
    const threshold = await getLowPerformanceThreshold(admin);
    if (computed.finalPercentage < threshold) {
      const { data: teachers } = await admin
        .from("course_teachers")
        .select("teacher_id")
        .eq("course_id", ac.activity.course_id);
      await notifyUsers(
        (teachers ?? []).map((t) => t.teacher_id as string),
        "bajo_desempeno",
        "Bajo desempeño detectado",
        `Una entrega obtuvo ${Math.round(computed.finalPercentage)}%, por debajo del umbral (${threshold}%).`,
        `/profesor/actividades/${ac.activity.id}`,
      );
    }

    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Error desconocido.";
    await logLLMUsage({
      callType: "evaluacion_final",
      callStatus: "error",
      model,
      promptVersion: PROMPT_VERSION,
      userId: submission.student_id as string,
      courseId: ac.activity.course_id,
      activityId: ac.activity.id,
      clinicalCaseId: ac.version.clinical_case_id,
      submissionId,
      charsSent: prompt.length,
      errorMessage: reason,
    });
    return { ok: false, reason };
  }
}

async function getLowPerformanceThreshold(
  admin: ReturnType<typeof createAdminClient>,
): Promise<number> {
  const { data } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "low_performance_threshold")
    .maybeSingle<{ value: unknown }>();
  const n = Number(data?.value);
  return Number.isFinite(n) ? n : 50;
}
