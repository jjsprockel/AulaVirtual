import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGES } from "@/config/stages";
import type { StageEvaluationData } from "@/types/evaluation";

/* El estudiante NUNCA lee clinical_case_versions por RLS (contiene las
   columnas "solución"). El servidor expone aquí SOLO la lista blanca de
   columnas de presentación, tras verificar la propiedad de la entrega. */

const PRESENTATION_COLUMNS =
  "title, chief_complaint, present_illness, relevant_history, medications, vital_signs, initial_physical_exam, progressive_information, available_paraclinics";

export interface ResolverStage {
  order: number;
  title: string;
  unlocked: boolean;
  id: string | null;
  requiresResponse: boolean;
  instruction: string | null;
  revealedInformation: string | null;
}

export interface ResolverResponse {
  stageId: string;
  status: string;
  responseText: string | null;
  draftText: string | null;
  autoSubmitted: boolean;
}

export interface ResolverData {
  submission: { id: string; status: string; currentStageOrder: number };
  activity: { id: string; name: string; resultsVisibility: string };
  presentation: {
    title: string;
    chiefComplaint: string | null;
    presentIllness: string | null;
    relevantHistory: string | null;
    medications: string | null;
    vitalSigns: Record<string, string | null>;
    initialPhysicalExam: string | null;
  };
  extraInfo: {
    progressive: Array<{ titulo: string; contenido: string }>;
    paraclinics: Array<{ nombre: string; resultado: string }>;
  } | null;
  stages: ResolverStage[];
  responses: Record<string, ResolverResponse>;
  evaluations: Record<string, StageEvaluationData>;
  deadline: string | null;
  hasFinalEvaluation: boolean;
  canWork: boolean;
}

export async function loadResolverData(
  submissionId: string,
): Promise<ResolverData | null> {
  const supabase = await createClient();

  // 1) Propiedad y reglas (RLS: solo la entrega propia es visible).
  const { data: submission } = await supabase
    .from("submissions")
    .select(
      `id, status, current_stage_order, started_at,
       activity_case:activity_cases(
         case_version_id,
         activity:activities(id, name, status, time_limit_minutes, closes_at,
                             allow_late_submissions, results_visibility)
       )`,
    )
    .eq("id", submissionId)
    .maybeSingle();

  if (!submission) return null;
  const ac = submission.activity_case as unknown as {
    case_version_id: string;
    activity: {
      id: string; name: string; status: string;
      time_limit_minutes: number | null; closes_at: string | null;
      allow_late_submissions: boolean; results_visibility: string;
    } | null;
  } | null;
  if (!ac?.activity) return null;

  const currentOrder = submission.current_stage_order as number;

  // 2) Etapas desbloqueadas (RLS ya limita a stage_order <= current).
  const { data: unlockedStages } = await supabase
    .from("case_stages")
    .select("id, stage_key, stage_order, requires_response, instruction, revealed_information")
    .eq("case_version_id", ac.case_version_id)
    .order("stage_order");

  const titleByKey = new Map(STAGES.map((s) => [s.key, s.title]));
  const byOrder = new Map(
    (unlockedStages ?? []).map((s) => [s.stage_order as number, s]),
  );

  const stages: ResolverStage[] = STAGES.map((def) => {
    const row = byOrder.get(def.order);
    return {
      order: def.order,
      title: titleByKey.get(def.key) ?? def.title,
      unlocked: Boolean(row),
      id: (row?.id as string) ?? null,
      requiresResponse: row ? (row.requires_response as boolean) : def.requiresResponse,
      instruction: (row?.instruction as string) ?? null,
      revealedInformation: (row?.revealed_information as string | null) ?? null,
    };
  });

  // 3) Respuestas y evaluaciones propias (RLS).
  const { data: responseRows } = await supabase
    .from("stage_responses")
    .select(
      "case_stage_id, status, response_text, draft_text, auto_submitted, evaluation:stage_evaluations(score, level, dimension_scores, strengths, improvement_areas, missed_clinical_data, guiding_question, formative_feedback, safety_flags)",
    )
    .eq("submission_id", submissionId);

  const responses: Record<string, ResolverResponse> = {};
  const evaluations: Record<string, StageEvaluationData> = {};
  for (const row of responseRows ?? []) {
    const stageId = row.case_stage_id as string;
    responses[stageId] = {
      stageId,
      status: row.status as string,
      responseText: row.response_text as string | null,
      draftText: row.draft_text as string | null,
      autoSubmitted: row.auto_submitted as boolean,
    };
    const evaluation = row.evaluation as unknown as StageEvaluationData | null;
    if (evaluation) evaluations[stageId] = evaluation;
  }

  // 4) Presentación del caso: lista blanca vía service_role.
  const admin = createAdminClient();
  const { data: version } = await admin
    .from("clinical_case_versions")
    .select(PRESENTATION_COLUMNS)
    .eq("id", ac.case_version_id)
    .maybeSingle<Record<string, unknown>>();

  if (!version) return null;

  const vitals = (version.vital_signs ?? {}) as Record<string, string | null>;
  const progressive = (version.progressive_information ?? []) as Array<{
    titulo?: string;
    contenido?: string;
  }>;
  const paraclinics = (version.available_paraclinics ?? []) as Array<{
    nombre?: string;
    resultado?: string;
  }>;

  // 5) Fecha límite efectiva.
  const candidates: number[] = [];
  if (ac.activity.time_limit_minutes && submission.started_at) {
    candidates.push(
      new Date(submission.started_at as string).getTime() +
        ac.activity.time_limit_minutes * 60_000,
    );
  }
  if (ac.activity.closes_at && !ac.activity.allow_late_submissions) {
    candidates.push(new Date(ac.activity.closes_at).getTime());
  }
  const deadline =
    candidates.length > 0 ? new Date(Math.min(...candidates)).toISOString() : null;

  const { data: finalEvaluation } = await supabase
    .from("final_evaluations")
    .select("id")
    .eq("submission_id", submissionId)
    .maybeSingle();

  const canWork =
    (submission.status as string) === "en_progreso" &&
    (ac.activity.status === "abierta" ||
      (ac.activity.status === "cerrada" && ac.activity.allow_late_submissions));

  return {
    submission: {
      id: submission.id as string,
      status: submission.status as string,
      currentStageOrder: currentOrder,
    },
    activity: {
      id: ac.activity.id,
      name: ac.activity.name,
      resultsVisibility: ac.activity.results_visibility,
    },
    presentation: {
      title: String(version.title ?? ""),
      chiefComplaint: (version.chief_complaint as string | null) ?? null,
      presentIllness: (version.present_illness as string | null) ?? null,
      relevantHistory: (version.relevant_history as string | null) ?? null,
      medications: (version.medications as string | null) ?? null,
      vitalSigns: vitals,
      initialPhysicalExam: (version.initial_physical_exam as string | null) ?? null,
    },
    // Regla 29.8: la información adicional se revela en la etapa 7.
    extraInfo:
      currentOrder >= 7
        ? {
            progressive: progressive.map((p) => ({
              titulo: p.titulo ?? "",
              contenido: p.contenido ?? "",
            })),
            paraclinics: paraclinics.map((p) => ({
              nombre: p.nombre ?? "",
              resultado: p.resultado ?? "",
            })),
          }
        : null,
    stages,
    responses,
    evaluations,
    deadline,
    hasFinalEvaluation: Boolean(finalEvaluation),
    canWork,
  };
}
