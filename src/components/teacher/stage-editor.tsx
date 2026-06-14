"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { saveStage } from "@/actions/cases";
import { stageSaveSchema, type StageSaveInput } from "@/lib/validations/teacher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface StageData {
  id: string;
  stage_order: number;
  title: string;
  instruction: string;
  revealed_information: string;
  expected_answer: string;
  evaluation_criteria: string;
  model_feedback: string;
  weight: number;
  requires_response: boolean;
  dimension_ids: string[];
}

export interface DimensionOption {
  id: string;
  name: string;
}

function StageForm({
  stage,
  dimensions,
}: {
  stage: StageData;
  dimensions: DimensionOption[];
}) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  const form = useForm<StageSaveInput>({
    resolver: zodResolver(stageSaveSchema),
    defaultValues: {
      stage_id: stage.id,
      instruction: stage.instruction,
      revealed_information: stage.revealed_information,
      expected_answer: stage.expected_answer,
      evaluation_criteria: stage.evaluation_criteria,
      model_feedback: stage.model_feedback,
      weight: stage.weight,
      dimension_ids: stage.dimension_ids,
    },
  });

  // Al cambiar de etapa seleccionada, recargar valores.
  React.useEffect(() => {
    form.reset({
      stage_id: stage.id,
      instruction: stage.instruction,
      revealed_information: stage.revealed_information,
      expected_answer: stage.expected_answer,
      evaluation_criteria: stage.evaluation_criteria,
      model_feedback: stage.model_feedback,
      weight: stage.weight,
      dimension_ids: stage.dimension_ids,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.id]);

  function onSubmit(values: StageSaveInput) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await saveStage(values);
      if (result.error) setServerError(result.error);
      if (result.success) toast.success(result.success);
    });
  }

  const err = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="instruction">Enunciado o instrucción para el estudiante</Label>
        <Textarea id="instruction" rows={3} {...form.register("instruction")} />
        {err.instruction ? (
          <p className="text-xs text-destructive" role="alert">{err.instruction.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="revealed_information">Información revelada en esta etapa</Label>
        <Textarea
          id="revealed_information"
          rows={3}
          placeholder="Texto que se muestra al estudiante al llegar a esta etapa (opcional)."
          {...form.register("revealed_information")}
        />
      </div>

      {stage.requires_response ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="expected_answer">Respuesta esperada</Label>
            <Textarea
              id="expected_answer"
              rows={4}
              placeholder="Referencia para la evaluación automática. El estudiante nunca la ve."
              {...form.register("expected_answer")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="evaluation_criteria">Criterios específicos de evaluación</Label>
            <Textarea
              id="evaluation_criteria"
              rows={3}
              placeholder="Criterios adicionales que la IA debe considerar (opcional)."
              {...form.register("evaluation_criteria")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="model_feedback">Retroalimentación modelo (opcional)</Label>
            <Textarea id="model_feedback" rows={3} {...form.register("model_feedback")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="weight">Peso de la etapa</Label>
              <Input id="weight" type="number" step="0.5" min="0" {...form.register("weight")} />
            </div>
            <div className="space-y-1.5">
              <Label>Dimensiones de rúbrica evaluadas</Label>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {dimensions.map((dim) => (
                  <label key={dim.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      value={dim.id}
                      className="size-4 accent-primary"
                      {...form.register("dimension_ids")}
                    />
                    {dim.name}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Esta etapa es informativa: no pide respuesta del estudiante ni se evalúa.
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Guardar etapa
      </Button>
    </form>
  );
}

/** Editor maestro: lista de 15 etapas a la izquierda, formulario a la derecha. */
export function StageEditor({
  stages,
  dimensions,
}: {
  stages: StageData[];
  dimensions: DimensionOption[];
}) {
  const [selected, setSelected] = React.useState(0);
  const stage = stages[selected];

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
      <nav aria-label="Etapas del caso">
        <ol className="space-y-0.5">
          {stages.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSelected(i)}
                aria-current={i === selected ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors",
                  i === selected
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent",
                )}
              >
                <span className="w-5 shrink-0 text-right tabular-nums opacity-70">
                  {s.stage_order}.
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {stage ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">
              Etapa {stage.stage_order} · {stage.title}
            </CardTitle>
            {!stage.requires_response ? <Badge variant="secondary">Informativa</Badge> : null}
          </CardHeader>
          <CardContent>
            <StageForm stage={stage} dimensions={dimensions} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
