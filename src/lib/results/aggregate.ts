import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGES } from "@/config/stages";
import type { StageEvaluationData } from "@/types/evaluation";

/* Agregaciones para los dashboards del profesor (c33–c34). Todo pasa por la
   sesión del profesor (RLS): solo ve entregas de actividades de sus cursos. */

export interface StudentResultRow {
  submissionId: string;
  studentName: string;
  caseTitle: string;
  status: string;
  finalPercentage: number | null;
  globalLevel: string | null;
  hasSafetyFlag: boolean;
  submittedAt: string | null;
}

export interface DimensionResultRow {
  dimensionId: string;
  dimensionName: string;
  average: number; // promedio 1–4
  count: number; // evaluaciones consideradas
  distribution: Record<string, number>; // por nivel
}

export interface ActivityResults {
  activity: { id: string; name: string; courseName: string; status: string };
  students: StudentResultRow[];
  dimensions: DimensionResultRow[];
  summary: {
    totalAssigned: number;
    evaluated: number;
    pending: number;
    safetyFlags: number;
    averagePercentage: number | null;
  };
}

/** Resultados consolidados de una actividad (seguimiento + por estudiante + por dimensión). */
export async function loadActivityResults(
  activityId: string,
): Promise<ActivityResults | null> {
  const supabase = await createClient();

  const { data: activity } = await supabase
    .from("activities")
    .select("id, name, status, course:courses(name)")
    .eq("id", activityId)
    .maybeSingle<{ id: string; name: string; status: string; course: { name: string } | null }>();

  if (!activity) return null;

  // Entregas de la actividad (RLS: solo si el profesor es del curso).
  const { data: submissions } = await supabase
    .from("submissions")
    .select(
      `id, status, submitted_at,
       student:profiles!submissions_student_id_fkey(full_name),
       activity_case:activity_cases!inner(activity_id, version:clinical_case_versions(title)),
       final:final_evaluations(final_percentage, global_level)`,
    )
    .eq("activity_case.activity_id", activityId);

  const submissionIds = (submissions ?? []).map((s) => s.id as string);

  // Banderas de seguridad por entrega.
  const safetyBySubmission = new Set<string>();
  const dimensionAgg = new Map<
    string,
    { name: string; scores: number[]; distribution: Record<string, number> }
  >();

  if (submissionIds.length > 0) {
    const { data: evals } = await supabase
      .from("stage_evaluations")
      .select(
        "has_safety_flag, dimension_scores, stage_response:stage_responses!inner(submission_id)",
      )
      .in("stage_response.submission_id", submissionIds);

    for (const ev of evals ?? []) {
      const subId = (ev.stage_response as unknown as { submission_id: string } | null)?.submission_id;
      if (ev.has_safety_flag && subId) safetyBySubmission.add(subId);

      const dims = (ev.dimension_scores ?? []) as Array<{
        dimension_id: string;
        dimension_name: string;
        score: number;
        level: string;
      }>;
      for (const d of dims) {
        const entry = dimensionAgg.get(d.dimension_id) ?? {
          name: d.dimension_name,
          scores: [],
          distribution: { insuficiente: 0, basico: 0, adecuado: 0, excelente: 0 },
        };
        entry.scores.push(Number(d.score));
        if (entry.distribution[d.level] !== undefined) entry.distribution[d.level]++;
        dimensionAgg.set(d.dimension_id, entry);
      }
    }
  }

  const students: StudentResultRow[] = (submissions ?? []).map((s) => {
    const final = (s.final as Array<{ final_percentage: number; global_level: string }>)?.[0];
    return {
      submissionId: s.id as string,
      studentName:
        (s.student as unknown as { full_name: string } | null)?.full_name ?? "—",
      caseTitle:
        (s.activity_case as unknown as { version: { title: string } | null } | null)?.version
          ?.title ?? "—",
      status: s.status as string,
      finalPercentage: final ? Number(final.final_percentage) : null,
      globalLevel: final?.global_level ?? null,
      hasSafetyFlag: safetyBySubmission.has(s.id as string),
      submittedAt: s.submitted_at as string | null,
    };
  });

  const dimensions: DimensionResultRow[] = Array.from(dimensionAgg.entries()).map(
    ([id, agg]) => ({
      dimensionId: id,
      dimensionName: agg.name,
      average:
        agg.scores.length > 0
          ? Number((agg.scores.reduce((a, b) => a + b, 0) / agg.scores.length).toFixed(2))
          : 0,
      count: agg.scores.length,
      distribution: agg.distribution,
    }),
  );

  const evaluated = students.filter((s) => s.finalPercentage !== null);
  const averagePercentage =
    evaluated.length > 0
      ? Number(
          (evaluated.reduce((a, s) => a + (s.finalPercentage ?? 0), 0) / evaluated.length).toFixed(1),
        )
      : null;

  return {
    activity: {
      id: activity.id,
      name: activity.name,
      courseName: activity.course?.name ?? "—",
      status: activity.status,
    },
    students,
    dimensions,
    summary: {
      totalAssigned: students.length,
      evaluated: evaluated.length,
      pending: students.filter((s) => s.status === "enviada" || s.status === "en_progreso").length,
      safetyFlags: students.filter((s) => s.hasSafetyFlag).length,
      averagePercentage,
    },
  };
}

// ----------------------------------------------------------------
// Revisión individual de una entrega (profesor/admin)
// ----------------------------------------------------------------

export interface SubmissionReview {
  studentName: string;
  courseName: string;
  groupName: string | null;
  activityName: string;
  caseTitle: string;
  submittedAt: string | null;
  status: string;
  final: {
    finalScore: number;
    finalPercentage: number;
    globalLevel: string;
    dimensionSummary: Array<{
      dimension_name: string;
      weighted_score: number;
      level: string;
      summary_feedback: string;
    }>;
    mainStrengths: string[];
    priorityImprovementAreas: string[];
    studyRecommendations: string[];
    comparison: string | null;
    cognitiveBiases: string[];
    teacherRecommendation: string | null;
    studentFeedback: string | null;
  } | null;
  stages: Array<{
    order: number;
    title: string;
    responseText: string | null;
    status: string;
    stageResponseId: string;
    evaluation: (StageEvaluationData & { score: number }) | null;
  }>;
}

/** Carga la revisión completa de una entrega para el profesor y para el PDF. */
export async function loadSubmissionReview(
  submissionId: string,
): Promise<SubmissionReview | null> {
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select(
      `id, status, submitted_at,
       student:profiles!submissions_student_id_fkey(full_name),
       activity_case:activity_cases(
         version:clinical_case_versions(title),
         activity:activities(name, course:courses(name, id))
       )`,
    )
    .eq("id", submissionId)
    .maybeSingle();

  if (!submission) return null;

  const ac = submission.activity_case as unknown as {
    version: { title: string } | null;
    activity: { name: string; course: { name: string; id: string } | null } | null;
  } | null;

  // Grupo del estudiante en el curso (informativo).
  let groupName: string | null = null;
  const studentName =
    (submission.student as unknown as { full_name: string } | null)?.full_name ?? "—";

  const [{ data: final }, { data: responses }] = await Promise.all([
    supabase
      .from("final_evaluations")
      .select(
        "final_score, final_percentage, global_level, dimension_summary, main_strengths, priority_improvement_areas, study_recommendations, comparison_with_expected_reasoning, probable_cognitive_biases, teacher_recommendation, student_feedback",
      )
      .eq("submission_id", submissionId)
      .maybeSingle<Record<string, unknown>>(),
    supabase
      .from("stage_responses")
      .select(
        "id, response_text, status, stage:case_stages(stage_order, stage_key, requires_response), evaluation:stage_evaluations(score, level, dimension_scores, strengths, improvement_areas, missed_clinical_data, guiding_question, formative_feedback, safety_flags)",
      )
      .eq("submission_id", submissionId),
  ]);

  const titleByKey = new Map(STAGES.map((s) => [s.key, s.title]));

  const stages = (responses ?? [])
    .map((r) => {
      const stage = r.stage as unknown as {
        stage_order: number;
        stage_key: string;
        requires_response: boolean;
      } | null;
      const ev = r.evaluation as unknown as (StageEvaluationData & { score: number }) | null;
      return {
        order: stage?.stage_order ?? 0,
        title: titleByKey.get(stage?.stage_key ?? "") ?? "",
        responseText: r.response_text as string | null,
        status: r.status as string,
        stageResponseId: r.id as string,
        evaluation: ev,
      };
    })
    .sort((a, b) => a.order - b.order);

  return {
    studentName,
    courseName: ac?.activity?.course?.name ?? "—",
    groupName,
    activityName: ac?.activity?.name ?? "—",
    caseTitle: ac?.version?.title ?? "—",
    submittedAt: submission.submitted_at as string | null,
    status: submission.status as string,
    final: final
      ? {
          finalScore: Number(final.final_score),
          finalPercentage: Number(final.final_percentage),
          globalLevel: String(final.global_level),
          dimensionSummary: (final.dimension_summary ?? []) as SubmissionReview["final"] extends null
            ? never
            : NonNullable<SubmissionReview["final"]>["dimensionSummary"],
          mainStrengths: (final.main_strengths ?? []) as string[],
          priorityImprovementAreas: (final.priority_improvement_areas ?? []) as string[],
          studyRecommendations: (final.study_recommendations ?? []) as string[],
          comparison: (final.comparison_with_expected_reasoning as string | null) ?? null,
          cognitiveBiases: (final.probable_cognitive_biases ?? []) as string[],
          teacherRecommendation: (final.teacher_recommendation as string | null) ?? null,
          studentFeedback: (final.student_feedback as string | null) ?? null,
        }
      : null,
    stages,
  };
}
