import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { loadSubmissionReview } from "@/lib/results/aggregate";
import { LEVEL_BADGE, LEVEL_LABEL_ES } from "@/types/evaluation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { StageFeedback } from "@/components/student/stage-feedback";
import { RetryButton } from "@/components/results/retry-button";

export const metadata: Metadata = { title: "Revisión individual" };

export default async function SubmissionReviewPage({
  params,
}: {
  params: Promise<{ id: string; submissionId: string }>;
}) {
  const { submissionId } = await params;
  const review = await loadSubmissionReview(submissionId);
  if (!review) notFound();

  const date = review.submittedAt
    ? format(new Date(review.submittedAt), "d MMM yyyy, HH:mm", { locale: es })
    : "—";

  return (
    <div className="space-y-6">
      <PageHeader
        title={review.studentName}
        description={`${review.caseTitle} · ${review.activityName}`}
      >
        {/* PDF individual: solo profesor/admin (regla 29.15). */}
        <Button asChild variant="outline">
          <a href={`/api/pdf/${submissionId}`} target="_blank" rel="noopener noreferrer">
            <Download aria-hidden="true" />
            Descargar PDF
          </a>
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <StatusBadge status={review.status} />
        <span>Curso: {review.courseName}</span>
        <span>· Entrega: {date}</span>
      </div>

      {review.final ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evaluación final</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-end gap-6">
                <p className="text-3xl font-semibold tabular-nums">
                  {Math.round(review.final.finalPercentage)}%
                </p>
                <Badge variant={LEVEL_BADGE[review.final.globalLevel] ?? "secondary"}>
                  {LEVEL_LABEL_ES[review.final.globalLevel] ?? review.final.globalLevel}
                </Badge>
              </div>
              {review.final.teacherRecommendation ? (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Recomendación para el profesor
                  </p>
                  <p className="text-sm">{review.final.teacherRecommendation}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {review.final.dimensionSummary.length > 0 ? (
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
                      <TableHead className="text-right">Puntaje</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {review.final.dimensionSummary.map((d, i) => (
                      <TableRow key={i}>
                        <TableCell>{d.dimension_name}</TableCell>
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
        </>
      ) : (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            La evaluación consolidada aún no está disponible para esta entrega.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Respuestas por etapa</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {review.stages
            .filter((s) => s.responseText || s.evaluation || s.status !== "borrador")
            .map((s, i) => (
              <div key={s.order} className="space-y-3">
                {i > 0 ? <Separator /> : null}
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">
                    Etapa {s.order} · {s.title}
                  </p>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={s.status} />
                    {s.status === "pendiente_evaluacion" ? (
                      <RetryButton stageResponseId={s.stageResponseId} />
                    ) : null}
                  </div>
                </div>
                {s.responseText ? (
                  <div className="rounded-md bg-secondary/50 p-3 text-sm">
                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Respuesta del estudiante
                    </p>
                    <p className="whitespace-pre-wrap">{s.responseText}</p>
                  </div>
                ) : null}
                {s.evaluation ? <StageFeedback evaluation={s.evaluation} /> : null}
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
