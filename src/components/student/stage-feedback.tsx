import { AlertTriangle, CircleHelp, Eye, Sparkles, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  LEVEL_BADGE,
  LEVEL_LABEL_ES,
  type StageEvaluationData,
} from "@/types/evaluation";

/** Retroalimentación formativa de una etapa (sección 17). */
export function StageFeedback({ evaluation }: { evaluation: StageEvaluationData }) {
  const level = String(evaluation.level);

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={LEVEL_BADGE[level] ?? "secondary"}>
          {LEVEL_LABEL_ES[level] ?? level}
        </Badge>
        <span className="tabular-nums text-muted-foreground">
          Puntaje de la etapa: {evaluation.score} / 4
        </span>
      </div>

      {evaluation.safety_flags.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Seguridad clínica</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-4">
              {evaluation.safety_flags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {evaluation.formative_feedback ? (
        <p className="whitespace-pre-wrap">{evaluation.formative_feedback}</p>
      ) : null}

      {evaluation.strengths.length > 0 ? (
        <div>
          <p className="flex items-center gap-1.5 font-medium">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Lo que hiciste bien
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-6 text-muted-foreground">
            {evaluation.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {evaluation.improvement_areas.length > 0 ? (
        <div>
          <p className="flex items-center gap-1.5 font-medium">
            <TrendingUp className="size-4 text-status-warning" aria-hidden="true" />
            Lo que debes mejorar
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-6 text-muted-foreground">
            {evaluation.improvement_areas.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {evaluation.missed_clinical_data.length > 0 ? (
        <div>
          <p className="flex items-center gap-1.5 font-medium">
            <Eye className="size-4 text-muted-foreground" aria-hidden="true" />
            Datos clínicos que pasaste por alto
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-6 text-muted-foreground">
            {evaluation.missed_clinical_data.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {evaluation.guiding_question ? (
        <div className="rounded-md bg-accent p-3">
          <p className="flex items-center gap-1.5 font-medium text-accent-foreground">
            <CircleHelp className="size-4" aria-hidden="true" />
            Pregunta orientadora
          </p>
          <p className="mt-1">{evaluation.guiding_question}</p>
        </div>
      ) : null}

      {evaluation.dimension_scores.length > 0 ? (
        <div>
          <Separator className="mb-3" />
          <p className="mb-2 font-medium">Nivel por dimensión</p>
          <ul className="space-y-2">
            {evaluation.dimension_scores.map((d) => (
              <li key={d.dimension_id} className="rounded-md border p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{d.dimension_name}</span>
                  <Badge variant={LEVEL_BADGE[String(d.level)] ?? "secondary"}>
                    {LEVEL_LABEL_ES[String(d.level)] ?? d.level} · {d.score}/4
                  </Badge>
                </div>
                {d.justification ? (
                  <p className="mt-1 text-muted-foreground">{d.justification}</p>
                ) : null}
                {d.recommendation ? (
                  <p className="mt-1 text-muted-foreground">
                    <span className="font-medium text-foreground">Recomendación:</span>{" "}
                    {d.recommendation}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
