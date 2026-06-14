import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClipboardCheck, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { STAGES } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { StageFeedback } from "@/components/student/stage-feedback";
import {
  LEVEL_BADGE,
  LEVEL_LABEL_ES,
  type FinalEvaluationData,
  type StageEvaluationData,
} from "@/types/evaluation";

export const metadata: Metadata = { title: "Resultado del caso" };

interface FinalRow extends FinalEvaluationData {
  id: string;
}

export default async function ResultPage({
  params,
}: {
  params: Promise<{ submissionId: string }>;
}) {
  const { submissionId } = await params;
  const supabase = await createClient();

  // RLS garantiza que solo el dueño (o su profesor/admin) ve esto.
  const { data: submission } = await supabase
    .from("submissions")
    .select(
      "id, status, activity_case:activity_cases(version:clinical_case_versions(title), activity:activities(name))",
    )
    .eq("id", submissionId)
    .maybeSingle<{
      id: string;
      status: string;
      activity_case: {
        version: { title: string } | null;
        activity: { name: string } | null;
      } | null;
    }>();

  if (!submission) notFound();

  const [{ data: final }, { data: responses }] = await Promise.all([
    supabase
      .from("final_evaluations")
      .select(
        "id, final_score, final_percentage, global_level, dimension_summary, main_strengths, priority_improvement_areas, study_recommendations, comparison_with_expected_reasoning, probable_cognitive_biases, student_feedback",
      )
      .eq("submission_id", submissionId)
      .maybeSingle<FinalRow>(),
    supabase
      .from("stage_responses")
      .select(
        "case_stage_id, response_text, stage:case_stages(stage_order, stage_key), evaluation:stage_evaluations(score, level, dimension_scores, strengths, improvement_areas, missed_clinical_data, guiding_question, formative_feedback, safety_flags)",
      )
      .eq("submission_id", submissionId),
  ]);

  const titleByKey = new Map(STAGES.map((s) => [s.key, s.title]));
  const stageRows = (responses ?? [])
    .map((r) => {
      const stage = r.stage as unknown as { stage_order: number; stage_key: string } | null;
      return {
        order: stage?.stage_order ?? 0,
        title: titleByKey.get(stage?.stage_key ?? "") ?? "",
        responseText: r.response_text as string | null,
        evaluation: r.evaluation as unknown as StageEvaluationData | null,
      };
    })
    .sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resultado del caso"
        description={`${submission.activity_case?.version?.title ?? ""} · ${submission.activity_case?.activity?.name ?? ""}`}
      />

      {!final ? (
        <Card>
          <CardContent className="flex items-center gap-3 pt-6 text-sm text-muted-foreground">
            <Clock className="size-5" aria-hidden="true" />
            La evaluación consolidada aún no está disponible. Si alguna etapa
            quedó pendiente de evaluación, el resultado final se generará cuando
            se complete.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Resumen global */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardCheck className="size-4" aria-hidden="true" />
                Evaluación consolidada
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-6">
                <div>
                  <p className="text-4xl font-semibold tabular-nums">
                    {Math.round(final.final_percentage)}%
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Puntaje: {final.final_score}
                  </p>
                </div>
                <Badge variant={LEVEL_BADGE[String(final.global_level)] ?? "secondary"} className="text-sm">
                  {LEVEL_LABEL_ES[String(final.global_level)] ?? final.global_level}
                </Badge>
              </div>

              {final.student_feedback ? (
                <p className="whitespace-pre-wrap text-sm">{final.student_feedback}</p>
              ) : null}
            </CardContent>
          </Card>

          {/* Desempeño por dimensión */}
          {final.dimension_summary.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Desempeño por dimensión</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dimensión</TableHead>
                      <TableHead>Nivel</TableHead>
                      <TableHead className="text-right">Puntaje ponderado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {final.dimension_summary.map((d) => (
                      <TableRow key={d.dimension_id}>
                        <TableCell>
                          <span className="font-medium">{d.dimension_name}</span>
                          {d.summary_feedback ? (
                            <p className="text-xs text-muted-foreground">{d.summary_feedback}</p>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant={LEVEL_BADGE[String(d.level)] ?? "secondary"}>
                            {LEVEL_LABEL_ES[String(d.level)] ?? d.level}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {Number(d.weighted_score).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}

          {/* Síntesis formativa */}
          <div className="grid gap-4 md:grid-cols-2">
            <FeedbackList title="Fortalezas principales" items={final.main_strengths} />
            <FeedbackList
              title="Aspectos prioritarios por mejorar"
              items={final.priority_improvement_areas}
            />
            <FeedbackList title="Recomendaciones de estudio" items={final.study_recommendations} />
            <FeedbackList
              title="Sesgos cognitivos probables"
              items={final.probable_cognitive_biases}
            />
          </div>

          {final.comparison_with_expected_reasoning ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Comparación con el razonamiento esperado
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm">
                  {final.comparison_with_expected_reasoning}
                </p>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}

      {/* Retroalimentación por etapa */}
      {stageRows.some((s) => s.evaluation) ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Retroalimentación por etapa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {stageRows
              .filter((s) => s.evaluation)
              .map((s, i) => (
                <div key={s.order} className="space-y-3">
                  {i > 0 ? <Separator /> : null}
                  <p className="font-medium">
                    Etapa {s.order} · {s.title}
                  </p>
                  {s.responseText ? (
                    <div className="rounded-md bg-secondary/50 p-3 text-sm">
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Tu respuesta
                      </p>
                      <p className="whitespace-pre-wrap">{s.responseText}</p>
                    </div>
                  ) : null}
                  <StageFeedback evaluation={s.evaluation!} />
                </div>
              ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function FeedbackList({ title, items }: { title: string; items: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
