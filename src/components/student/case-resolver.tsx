"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FlaskConical,
  Loader2,
  Lock,
  Save,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  continueInfoStage,
  saveDraft,
  submitStage,
} from "@/actions/submissions";
import type { ResolverData } from "@/lib/student/resolver-data";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/shared/status-badge";
import { StageFeedback } from "@/components/student/stage-feedback";

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm">{value}</p>
    </div>
  );
}

function useCountdown(deadline: string | null) {
  const [remaining, setRemaining] = React.useState<number | null>(() =>
    deadline ? new Date(deadline).getTime() - Date.now() : null,
  );

  React.useEffect(() => {
    if (!deadline) return;
    const tick = () => setRemaining(new Date(deadline).getTime() - Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadline]);

  return remaining;
}

export function CaseResolver({ data }: { data: ResolverData }) {
  const router = useRouter();
  const currentStage = data.stages.find((s) => s.order === data.submission.currentStageOrder);
  const currentResponse = currentStage?.id ? data.responses[currentStage.id] : undefined;

  const [text, setText] = React.useState(currentResponse?.draftText ?? "");
  const [pending, startTransition] = React.useTransition();
  const [savedAt, setSavedAt] = React.useState<string>();
  const autoSubmittedRef = React.useRef(false);

  const remaining = useCountdown(data.canWork ? data.deadline : null);
  const finished = data.submission.currentStageOrder > 15 || !data.canWork;

  // Reglas 12.* y 29.4: solo se trabaja la etapa actual; las siguientes esperan.
  const canEditNow =
    data.canWork &&
    Boolean(currentStage?.requiresResponse) &&
    (!currentResponse || currentResponse.status === "borrador");

  // Autosave del borrador con debounce (regla 29.2/29: se conserva el borrador).
  React.useEffect(() => {
    if (!canEditNow || !currentStage?.id) return;
    const handle = setTimeout(() => {
      void saveDraft({
        submission_id: data.submission.id,
        case_stage_id: currentStage.id!,
        draft_text: text,
      }).then((r) => {
        if (r.success) setSavedAt(new Date().toLocaleTimeString("es"));
      });
    }, 1500);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, canEditNow, currentStage?.id]);

  const doSubmit = React.useCallback(
    (auto: boolean) => {
      if (!currentStage?.id) return;
      startTransition(async () => {
        const result = await submitStage({
          submission_id: data.submission.id,
          case_stage_id: currentStage.id!,
          text,
          auto,
        });
        if (result.error) {
          toast.error(result.error);
          return;
        }
        toast.success(result.success ?? "Respuesta enviada.");
        router.refresh();
      });
    },
    [currentStage?.id, data.submission.id, text, router],
  );

  // Autoenvío al expirar el tiempo (regla 29: se envía lo escrito).
  React.useEffect(() => {
    if (remaining === null || !canEditNow) return;
    if (remaining <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      doSubmit(true);
    }
  }, [remaining, canEditNow, doSubmit]);

  function continueInfo() {
    startTransition(async () => {
      await continueInfoStage(data.submission.id);
      router.refresh();
    });
  }

  const minutes = remaining !== null ? Math.max(0, Math.floor(remaining / 60000)) : null;
  const seconds = remaining !== null ? Math.max(0, Math.floor((remaining % 60000) / 1000)) : null;
  const lowTime = remaining !== null && remaining < 120_000;

  return (
    <div className="space-y-4">
      {/* Barra superior: progreso por etapas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{data.presentation.title || "Caso clínico"}</h1>
          <p className="text-sm text-muted-foreground">{data.activity.name}</p>
        </div>
        {minutes !== null ? (
          <Badge variant={lowTime ? "danger" : "secondary"} className="gap-1.5 text-sm">
            <Clock className="size-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </span>
          </Badge>
        ) : null}
      </div>

      <nav aria-label="Progreso por etapas">
        <ol className="flex flex-wrap gap-1.5">
          {data.stages.map((s) => {
            const state =
              s.order < data.submission.currentStageOrder
                ? "done"
                : s.order === data.submission.currentStageOrder
                  ? "current"
                  : "locked";
            return (
              <li key={s.order}>
                <span
                  title={`${s.order}. ${s.title}`}
                  aria-current={state === "current" ? "step" : undefined}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-md border text-xs font-medium tabular-nums",
                    state === "done" && "border-primary/40 bg-accent text-accent-foreground",
                    state === "current" && "border-primary bg-primary text-primary-foreground",
                    state === "locked" && "bg-card text-muted-foreground",
                  )}
                >
                  {state === "locked" ? <Lock className="size-3" aria-hidden="true" /> : s.order}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Panel izquierdo: información del caso revelada */}
        <Card className="lg:sticky lg:top-20 lg:self-start">
          <CardHeader>
            <CardTitle className="text-base">Información del caso</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Motivo de consulta" value={data.presentation.chiefComplaint} />
            <Field label="Enfermedad actual" value={data.presentation.presentIllness} />
            <Field label="Antecedentes" value={data.presentation.relevantHistory} />
            <Field label="Medicamentos" value={data.presentation.medications} />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Signos vitales
              </p>
              <p className="mt-0.5 text-sm">
                FC {data.presentation.vitalSigns.fc ?? "—"} · FR {data.presentation.vitalSigns.fr ?? "—"} ·
                TA {data.presentation.vitalSigns.ta ?? "—"} · T° {data.presentation.vitalSigns.temp ?? "—"} ·
                SatO₂ {data.presentation.vitalSigns.sato2 ?? "—"}
              </p>
            </div>
            <Field label="Examen físico inicial" value={data.presentation.initialPhysicalExam} />

            {data.extraInfo ? (
              <>
                <Separator />
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <FlaskConical className="size-4 text-primary" aria-hidden="true" />
                  Información adicional revelada
                </p>
                {data.extraInfo.progressive.map((p, i) => (
                  <Field key={`p-${i}`} label={p.titulo} value={p.contenido} />
                ))}
                {data.extraInfo.paraclinics.map((p, i) => (
                  <Field key={`q-${i}`} label={p.nombre} value={p.resultado} />
                ))}
              </>
            ) : null}
          </CardContent>
        </Card>

        {/* Panel derecho: etapa actual */}
        <div className="space-y-4">
          {finished ? (
            <Card>
              <CardContent className="space-y-3 pt-6 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
                  Caso completado
                </p>
                <p className="text-muted-foreground">
                  {data.hasFinalEvaluation
                    ? "Tu evaluación consolidada está lista."
                    : "Tus respuestas fueron registradas."}
                </p>
                {data.hasFinalEvaluation ? (
                  <Button asChild>
                    <a href={`/estudiante/resultado/${data.submission.id}`}>
                      Ver resultado final
                      <ChevronRight aria-hidden="true" />
                    </a>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : currentStage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Etapa {currentStage.order} · {currentStage.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {currentStage.instruction ? (
                  <p className="text-sm">{currentStage.instruction}</p>
                ) : null}
                {currentStage.revealedInformation ? (
                  <Alert>
                    <FlaskConical aria-hidden="true" />
                    <AlertDescription>{currentStage.revealedInformation}</AlertDescription>
                  </Alert>
                ) : null}

                {!currentStage.requiresResponse ? (
                  <Button onClick={continueInfo} disabled={pending}>
                    {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                    Continuar
                    <ChevronRight aria-hidden="true" />
                  </Button>
                ) : currentResponse && currentResponse.status !== "borrador" ? (
                  <StageStatusPanel
                    status={currentResponse.status}
                    text={currentResponse.responseText}
                  />
                ) : (
                  <div className="space-y-3">
                    <Textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={8}
                      placeholder="Escribe tu respuesta…"
                      disabled={pending || !data.canWork}
                      aria-label={`Respuesta de la etapa ${currentStage.order}`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {savedAt ? `Borrador guardado a las ${savedAt}` : "El borrador se guarda solo."}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          disabled={pending || !data.canWork}
                          onClick={() =>
                            startTransition(async () => {
                              const r = await saveDraft({
                                submission_id: data.submission.id,
                                case_stage_id: currentStage.id!,
                                draft_text: text,
                              });
                              if (r.success) {
                                setSavedAt(new Date().toLocaleTimeString("es"));
                                toast.success("Borrador guardado.");
                              } else if (r.error) toast.error(r.error);
                            })
                          }
                        >
                          <Save aria-hidden="true" />
                          Guardar borrador
                        </Button>
                        <Button disabled={pending || !data.canWork} onClick={() => doSubmit(false)}>
                          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
                          Enviar etapa
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Una vez enviada, la respuesta queda bloqueada y se evalúa de
                      inmediato. La siguiente etapa se habilita al terminar la evaluación.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Retroalimentación de la etapa actual ya evaluada */}
          {currentStage?.id &&
          data.evaluations[currentStage.id] &&
          data.activity.resultsVisibility === "inmediata" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Retroalimentación de esta etapa</CardTitle>
              </CardHeader>
              <CardContent>
                <StageFeedback evaluation={data.evaluations[currentStage.id]!} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StageStatusPanel({
  status,
  text,
}: {
  status: string;
  text: string | null;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
        <StatusBadge status={status} />
      </div>
      {text ? (
        <div className="rounded-md bg-secondary/50 p-3 text-sm">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Tu respuesta
          </p>
          <p className="whitespace-pre-wrap">{text}</p>
        </div>
      ) : null}
      {status === "en_evaluacion" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Evaluando tu respuesta…
        </p>
      ) : null}
      {status === "pendiente_evaluacion" ? (
        <Alert>
          <AlertDescription>
            Tu respuesta quedó pendiente de evaluación. Podrás continuar cuando
            se complete; vuelve a entrar más tarde.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
