import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notifications";
import {
  callGemini,
  GeminiNotConfiguredError,
  PROMPT_VERSION,
  resolveModel,
} from "@/lib/gemini/client";
import { buildStageEvaluationPrompt } from "@/lib/gemini/prompts/buildStageEvaluationPrompt";
import { validateStageJson } from "@/lib/gemini/validateEvaluationJson";
import {
  checkConsumptionLimits,
  type LimitContext,
} from "@/lib/gemini/checkConsumptionLimits";
import { estimateCost, logLLMUsage } from "@/lib/gemini/logLLMUsage";
import { generateFinalEvaluation } from "@/lib/gemini/generateFinalEvaluation";

interface EvaluationResult {
  ok: boolean;
  pending?: boolean;
  blocked?: boolean;
  reason?: string;
}

/**
 * c29 — Evalúa una etapa enviada de extremo a extremo:
 *  1. Reúne el contexto (caso revelado, illness script, rúbrica, previas).
 *  2. Valida límites de consumo (sección 28).
 *  3. Llama a Gemini con reintentos y valida el JSON (secciones 14–15).
 *  4. Persiste stage_evaluations, registra uso, avanza la etapa.
 *  5. Genera banderas de seguridad/alertas y, en la etapa 14, la final.
 *  Si algo falla: la respuesta queda 'pendiente_evaluacion' SIN perder texto.
 */
export async function evaluateStage(
  stageResponseId: string,
): Promise<EvaluationResult> {
  const admin = createAdminClient();

  // ---- 1. Contexto de la respuesta ----
  const { data: response } = await admin
    .from("stage_responses")
    .select(
      `id, response_text, submission_id,
       stage:case_stages(
         id, stage_order, stage_key, instruction, expected_answer, evaluation_criteria,
         case_version_id,
         dimensions:case_stage_dimensions(dimension:rubric_dimensions(id, name, description))
       )`,
    )
    .eq("id", stageResponseId)
    .maybeSingle();

  if (!response) return { ok: false, reason: "Respuesta no encontrada." };

  const stage = response.stage as unknown as {
    id: string;
    stage_order: number;
    stage_key: string;
    instruction: string;
    expected_answer: string | null;
    evaluation_criteria: string | null;
    case_version_id: string;
    dimensions: Array<{ dimension: { id: string; name: string; description: string | null } | null }>;
  } | null;
  if (!stage) return { ok: false, reason: "Etapa no encontrada." };

  // Submission → actividad, curso, caso, estudiante (para límites/registro).
  const { data: submission } = await admin
    .from("submissions")
    .select(
      `id, student_id, current_stage_order,
       activity_case:activity_cases(
         case_version_id,
         activity:activities(id, course_id, rubric_template_id),
         version:clinical_case_versions(
           clinical_case_id, illness_script_version_id,
           expected_main_diagnosis, expected_differentials,
           expected_discriminating_findings, expected_cognitive_biases
         )
       )`,
    )
    .eq("id", response.submission_id)
    .maybeSingle();

  const ac = submission?.activity_case as unknown as {
    case_version_id: string;
    activity: { id: string; course_id: string; rubric_template_id: string | null } | null;
    version: {
      clinical_case_id: string;
      illness_script_version_id: string;
    } | null;
  } | null;

  if (!submission || !ac?.activity || !ac.version) {
    return { ok: false, reason: "Contexto incompleto." };
  }

  const limitCtx: LimitContext = {
    userId: submission.student_id as string,
    courseId: ac.activity.course_id,
    activityId: ac.activity.id,
  };
  const model = await resolveModel();

  // ---- 2. Límites de consumo ----
  const limit = await checkConsumptionLimits(limitCtx);
  if (!limit.allowed) {
    await admin
      .from("stage_responses")
      .update({ status: "pendiente_evaluacion" })
      .eq("id", stageResponseId);
    await logLLMUsage({
      callType: "evaluacion_etapa",
      callStatus: "bloqueada_por_limite",
      model,
      promptVersion: PROMPT_VERSION,
      userId: limitCtx.userId,
      courseId: limitCtx.courseId,
      activityId: limitCtx.activityId,
      clinicalCaseId: ac.version.clinical_case_id,
      submissionId: response.submission_id as string,
      stageResponseId,
      errorMessage: limit.reason,
    });
    // Avisar a profesores del curso.
    await notifyTeachers(ac.activity.course_id, "evaluacion_pendiente",
      "Límite de consumo alcanzado",
      limit.reason ?? "Se bloqueó una evaluación por límite de consumo.");
    return { ok: false, blocked: true, reason: limit.reason };
  }

  // ---- Contexto experto y revelado ----
  const { data: scriptVersion } = await admin
    .from("illness_script_versions")
    .select("*")
    .eq("id", ac.version.illness_script_version_id)
    .maybeSingle<Record<string, string | null>>();

  const formationLevel =
    (scriptVersion?.formation_level as "semiologia" | "medicina_interna") ?? "semiologia";

  // Información revelada HASTA esta etapa (regla crítica: nada futuro).
  const { data: revealedStages } = await admin
    .from("case_stages")
    .select("stage_order, instruction, revealed_information")
    .eq("case_version_id", stage.case_version_id)
    .lte("stage_order", stage.stage_order)
    .order("stage_order");

  const { data: caseVersion } = await admin
    .from("clinical_case_versions")
    .select(
      "chief_complaint, present_illness, relevant_history, medications, vital_signs, initial_physical_exam, progressive_information, available_paraclinics, expected_main_diagnosis, expected_differentials, expected_discriminating_findings, expected_cognitive_biases",
    )
    .eq("id", stage.case_version_id)
    .maybeSingle<Record<string, unknown>>();

  const revealedCaseInfo = buildRevealedInfo(caseVersion, revealedStages ?? [], stage.stage_order);

  // Rúbrica: descriptores de nivel.
  const { data: rubric } = await admin
    .from("rubric_templates")
    .select("level_descriptors")
    .eq("id", ac.activity.rubric_template_id ?? "")
    .maybeSingle<{ level_descriptors: Record<string, string> }>();

  // Respuestas previas del estudiante (coherencia).
  const { data: prevRows } = await admin
    .from("stage_responses")
    .select("response_text, stage:case_stages(stage_order, stage_key)")
    .eq("submission_id", response.submission_id)
    .not("response_text", "is", null);

  const previousResponses = (prevRows ?? [])
    .map((r) => {
      const s = r.stage as unknown as { stage_order: number; stage_key: string } | null;
      return { order: s?.stage_order ?? 0, key: s?.stage_key ?? "", answer: r.response_text as string };
    })
    .filter((r) => r.order < stage.stage_order)
    .sort((a, b) => a.order - b.order)
    .map((r) => ({ stage: r.key, answer: r.answer }));

  const dimensions = stage.dimensions
    .map((d) => d.dimension)
    .filter((d): d is { id: string; name: string; description: string | null } => Boolean(d));

  const prompt = buildStageEvaluationPrompt({
    formationLevel,
    illnessScript: scriptVersion ?? {},
    revealedCaseInfo,
    stageTitle: stage.stage_key,
    stageInstruction: stage.instruction,
    expectedAnswer: stage.expected_answer,
    evaluationCriteria: stage.evaluation_criteria,
    dimensions,
    levelDescriptors:
      rubric?.level_descriptors ?? {
        insuficiente: "Respuesta ausente, incorrecta o no justificada.",
        basico: "Parcialmente correcta pero incompleta o poco discriminante.",
        adecuado: "Correcta, pertinente y con justificación aceptable.",
        excelente: "Clara, jerarquizada, discriminante y bien argumentada.",
      },
    studentResponse: response.response_text as string,
    previousResponses,
  });

  // ---- 3. Llamada con reintentos ----
  const maxRetries = await getMaxRetries(admin);
  let lastError = "";

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await callGemini(prompt);
      const validation = validateStageJson(result.text);

      await logLLMUsage({
        callType: "evaluacion_etapa",
        callStatus: validation.ok ? "exitosa" : "error",
        model: result.model,
        promptVersion: PROMPT_VERSION,
        userId: limitCtx.userId,
        courseId: limitCtx.courseId,
        activityId: limitCtx.activityId,
        clinicalCaseId: ac.version.clinical_case_id,
        submissionId: response.submission_id as string,
        stageResponseId,
        charsSent: prompt.length,
        charsReceived: result.text.length,
        tokensInput: result.usage.promptTokens,
        tokensOutput: result.usage.outputTokens,
        estimatedCostUsd: estimateCost(result.model, result.usage.promptTokens, result.usage.outputTokens),
        retryNumber: attempt,
        errorMessage: validation.ok ? null : validation.error,
      });

      if (!validation.ok) {
        lastError = validation.error;
        continue; // reintentar
      }

      const data = validation.data;

      // ---- 4. Persistir evaluación ----
      await admin.from("stage_evaluations").upsert(
        {
          stage_response_id: stageResponseId,
          model_used: result.model,
          prompt_version: PROMPT_VERSION,
          score: data.score,
          level: data.level,
          dimension_scores: data.dimension_scores,
          strengths: data.strengths,
          improvement_areas: data.improvement_areas,
          missed_clinical_data: data.missed_clinical_data,
          guiding_question: data.guiding_question,
          formative_feedback: data.formative_feedback,
          safety_flags: data.safety_flags,
          confidence: data.confidence,
          raw_response: data,
          retry_count: attempt,
        },
        { onConflict: "stage_response_id" },
      );

      await admin
        .from("stage_responses")
        .update({ status: "evaluada" })
        .eq("id", stageResponseId);

      await logAudit({
        actorId: null,
        action: "evaluacion_ia",
        entityType: "stage_responses",
        entityId: stageResponseId,
        details: { score: data.score, level: data.level },
      });

      // ---- 5a. Bandera de seguridad clínica → alerta al profesor ----
      if (data.safety_flags.length > 0) {
        await notifyTeachers(
          ac.activity.course_id,
          "bandera_seguridad",
          "Bandera de seguridad clínica",
          `Una respuesta presentó un riesgo de seguridad: ${data.safety_flags[0]}`,
          `/profesor/actividades/${ac.activity.id}`,
        );
      }

      // ---- 5b. Avanzar etapa (regla 29.4) ----
      await advanceStage(admin, response.submission_id as string, stage.case_version_id, stage.stage_order);

      // ---- 5c. Tras la etapa 14, generar la evaluación final ----
      if (stage.stage_order >= 14) {
        await generateFinalEvaluation(response.submission_id as string);
      }

      return { ok: true };
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Error desconocido.";

      await logLLMUsage({
        callType: "evaluacion_etapa",
        callStatus: "error",
        model,
        promptVersion: PROMPT_VERSION,
        userId: limitCtx.userId,
        courseId: limitCtx.courseId,
        activityId: limitCtx.activityId,
        clinicalCaseId: ac.version.clinical_case_id,
        submissionId: response.submission_id as string,
        stageResponseId,
        charsSent: prompt.length,
        retryNumber: attempt,
        errorMessage: lastError,
      });

      if (error instanceof GeminiNotConfiguredError) break; // no reintentar
    }
  }

  // ---- Fallo: pendiente sin perder la respuesta (regla 29.5) ----
  await admin
    .from("stage_responses")
    .update({ status: "pendiente_evaluacion" })
    .eq("id", stageResponseId);

  await logAudit({
    actorId: null,
    action: "error_evaluacion_ia",
    entityType: "stage_responses",
    entityId: stageResponseId,
    details: { error: lastError },
  });

  await notifyUsers(
    [submission.student_id as string],
    "evaluacion_pendiente",
    "Evaluación pendiente",
    "Tu respuesta quedó pendiente de evaluación. Podrás continuar cuando se complete.",
  );

  return { ok: false, pending: true, reason: lastError };
}

// ---------------- utilidades ----------------

function buildRevealedInfo(
  caseVersion: Record<string, unknown> | null,
  stages: Array<{ stage_order: number; revealed_information: string | null }>,
  currentOrder: number,
): string {
  if (!caseVersion) return "";
  const parts: string[] = [];
  const v = caseVersion;
  if (v.chief_complaint) parts.push(`Motivo de consulta: ${v.chief_complaint}`);
  if (v.present_illness) parts.push(`Enfermedad actual: ${v.present_illness}`);
  if (v.relevant_history) parts.push(`Antecedentes: ${v.relevant_history}`);
  if (v.medications) parts.push(`Medicamentos: ${v.medications}`);
  const vitals = (v.vital_signs ?? {}) as Record<string, string | null>;
  parts.push(
    `Signos vitales: FC ${vitals.fc ?? "—"}, FR ${vitals.fr ?? "—"}, TA ${vitals.ta ?? "—"}, T° ${vitals.temp ?? "—"}, SatO2 ${vitals.sato2 ?? "—"}`,
  );
  if (v.initial_physical_exam) parts.push(`Examen físico inicial: ${v.initial_physical_exam}`);

  // Información adicional/paraclínicos: solo si se llegó a la etapa 7.
  if (currentOrder >= 7) {
    const prog = (v.progressive_information ?? []) as Array<{ titulo?: string; contenido?: string }>;
    for (const p of prog) parts.push(`${p.titulo}: ${p.contenido}`);
    const para = (v.available_paraclinics ?? []) as Array<{ nombre?: string; resultado?: string }>;
    for (const p of para) parts.push(`${p.nombre}: ${p.resultado}`);
  }

  // Información específica de cada etapa revelada.
  for (const s of stages) {
    if (s.revealed_information) parts.push(s.revealed_information);
  }

  return parts.join("\n");
}

async function advanceStage(
  admin: ReturnType<typeof createAdminClient>,
  submissionId: string,
  caseVersionId: string,
  currentOrder: number,
): Promise<void> {
  if (currentOrder >= 15) return;

  // Avanzar; si la siguiente etapa es informativa (p. ej. la 15 de cierre),
  // el estudiante la avanzará con "Continuar".
  const nextOrder = currentOrder + 1;
  await admin
    .from("submissions")
    .update({ current_stage_order: nextOrder })
    .eq("id", submissionId);

  // Si llegamos a la última etapa, marcar la entrega como enviada.
  if (nextOrder >= 15) {
    await admin
      .from("submissions")
      .update({ status: "enviada", submitted_at: new Date().toISOString() })
      .eq("id", submissionId);
  }
}

async function getMaxRetries(
  admin: ReturnType<typeof createAdminClient>,
): Promise<number> {
  const { data } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "llm_max_retries")
    .maybeSingle<{ value: unknown }>();
  const n = Number(data?.value);
  return Number.isFinite(n) ? n : 2;
}

async function notifyTeachers(
  courseId: string,
  type: "bandera_seguridad" | "evaluacion_pendiente" | "bajo_desempeno",
  title: string,
  body: string,
  link?: string,
): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("course_teachers")
    .select("teacher_id")
    .eq("course_id", courseId);
  const ids = (data ?? []).map((r) => r.teacher_id as string);
  await notifyUsers(ids, type, title, body, link);
}
