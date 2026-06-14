"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Save,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActionResult } from "@/actions/auth";

export interface WizardStep {
  title: string;
  description?: string;
  content: React.ReactNode;
}

/**
 * Asistente paso a paso con riel de progreso (firma visual de la plataforma).
 * "Siguiente" guarda el borrador antes de avanzar; el borrador puede
 * guardarse en cualquier paso; el último paso ofrece publicar.
 */
export function StepWizard({
  steps,
  getValues,
  onSaveDraft,
  onPublish,
  publishLabel = "Publicar",
}: {
  steps: WizardStep[];
  getValues: () => Record<string, unknown>;
  onSaveDraft: (values: Record<string, unknown>) => Promise<ActionResult>;
  onPublish: (values: Record<string, unknown>) => Promise<ActionResult>;
  publishLabel?: string;
}) {
  const [current, setCurrent] = React.useState(0);
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  const isLast = current === steps.length - 1;
  const step = steps[current]!;

  function saveDraft(advance: boolean) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await onSaveDraft(getValues());
      if (result?.error) {
        setServerError(result.error);
        return;
      }
      toast.success("Borrador guardado.");
      if (advance) setCurrent((c) => Math.min(c + 1, steps.length - 1));
    });
  }

  function publish() {
    setServerError(undefined);
    startTransition(async () => {
      const result = await onPublish(getValues());
      if (result?.error) setServerError(result.error);
      // En éxito la action redirige.
    });
  }

  return (
    <div className="space-y-5">
      {/* Riel de pasos */}
      <nav aria-label="Pasos del asistente">
        <ol className="flex flex-wrap gap-1.5">
          {steps.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-current={i === current ? "step" : undefined}
                title={s.title}
                className={cn(
                  "flex size-8 items-center justify-center rounded-md border text-xs font-medium tabular-nums transition-colors",
                  i === current
                    ? "border-primary bg-primary text-primary-foreground"
                    : i < current
                      ? "border-primary/40 bg-accent text-accent-foreground"
                      : "bg-card text-muted-foreground hover:bg-accent",
                )}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Paso {current + 1} de {steps.length} · {step.title}
          </CardTitle>
          {step.description ? (
            <CardDescription>{step.description}</CardDescription>
          ) : null}
        </CardHeader>
        <CardContent>{step.content}</CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={current === 0 || pending}
          onClick={() => setCurrent((c) => Math.max(0, c - 1))}
        >
          <ChevronLeft aria-hidden="true" />
          Anterior
        </Button>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => saveDraft(false)}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            Guardar borrador
          </Button>

          {isLast ? (
            <Button type="button" disabled={pending} onClick={publish}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
              {publishLabel}
            </Button>
          ) : (
            <Button type="button" disabled={pending} onClick={() => saveDraft(true)}>
              Siguiente
              <ChevronRight aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
