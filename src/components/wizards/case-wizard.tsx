"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { AlertTriangle, CheckCircle2, ListOrdered, XCircle } from "lucide-react";
import { publishCase, saveCaseDraft } from "@/actions/cases";
import type { CaseDraftInput } from "@/lib/validations/teacher";
import {
  CASE_TYPE_LABEL,
  DIFFICULTY_LABEL,
  FICTIONAL_WARNING,
  STAGES,
} from "@/config/stages";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StepWizard, type WizardStep } from "@/components/wizards/step-wizard";
import { ItemListField } from "@/components/wizards/item-list-field";

const REQUIRED_FOR_PUBLISH: Array<{ key: keyof CaseDraftInput; label: string }> = [
  { key: "title", label: "Título del caso" },
  { key: "chief_complaint", label: "Motivo de consulta" },
  { key: "present_illness", label: "Enfermedad actual" },
  { key: "relevant_history", label: "Antecedentes relevantes" },
  { key: "medications", label: "Medicamentos" },
  { key: "initial_physical_exam", label: "Examen físico inicial" },
  { key: "expected_main_diagnosis", label: "Diagnóstico principal esperado" },
  { key: "expected_differentials", label: "Diagnósticos diferenciales esperados" },
  { key: "expected_discriminating_findings", label: "Hallazgos discriminantes esperados" },
  { key: "expected_cognitive_biases", label: "Sesgos cognitivos esperados" },
  { key: "teacher_model_feedback", label: "Retroalimentación modelo" },
];

export function CaseWizard({
  caseId,
  scriptName,
  formationLevel,
  initial,
}: {
  caseId: string;
  scriptName: string;
  formationLevel: "semiologia" | "medicina_interna";
  initial: CaseDraftInput;
}) {
  const form = useForm<CaseDraftInput>({ defaultValues: initial });
  const values = form.watch();

  const textareaStep = (
    field: keyof CaseDraftInput,
    title: string,
    description?: string,
    rows = 5,
  ): WizardStep => ({
    title,
    description,
    content: (
      <div className="space-y-1.5">
        <Label htmlFor={String(field)}>{title}</Label>
        <Textarea id={String(field)} rows={rows} {...form.register(field as never)} />
      </div>
    ),
  });

  const completeness = REQUIRED_FOR_PUBLISH.map((item) => ({
    ...item,
    done: Boolean(String(values[item.key] ?? "").trim()),
  }));
  const missing = completeness.filter((c) => !c.done);

  const steps: WizardStep[] = [
    {
      title: "Illness script asociado",
      description: "El caso queda vinculado a la versión publicada del script.",
      content: (
        <div className="space-y-4">
          <p className="text-sm">
            Este caso pertenece al illness script{" "}
            <span className="font-medium">{scriptName}</span> (
            {formationLevel === "semiologia" ? "Semiología" : "Medicina interna"}).
          </p>
          <Alert>
            <AlertTriangle aria-hidden="true" />
            <AlertTitle>Casos ficticios</AlertTitle>
            <AlertDescription>{FICTIONAL_WARNING}</AlertDescription>
          </Alert>
        </div>
      ),
    },
    {
      title: "Datos generales del caso",
      content: (
        <div className="max-w-lg space-y-1.5">
          <Label htmlFor="title">Título del caso</Label>
          <Input
            id="title"
            {...form.register("title")}
            placeholder="p. ej. Disnea progresiva en adulto mayor"
          />
        </div>
      ),
    },
    {
      title: "Tipo y dificultad",
      content: (
        <div className="grid max-w-lg gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="case_type">Tipo de caso</Label>
            <Select id="case_type" {...form.register("case_type")}>
              {Object.entries(CASE_TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="difficulty">Nivel de dificultad</Label>
            <Select id="difficulty" {...form.register("difficulty")}>
              {Object.entries(DIFFICULTY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </div>
        </div>
      ),
    },
    textareaStep("chief_complaint", "Motivo de consulta", "En palabras del paciente ficticio.", 3),
    textareaStep("present_illness", "Enfermedad actual"),
    textareaStep("relevant_history", "Antecedentes relevantes"),
    textareaStep("medications", "Medicamentos", "Escribe «Ninguno» si no aplica.", 3),
    {
      title: "Signos vitales",
      content: (
        <div className="grid max-w-2xl gap-3 sm:grid-cols-5">
          {(
            [
              ["vs_fc", "FC (lpm)"],
              ["vs_fr", "FR (rpm)"],
              ["vs_ta", "TA (mmHg)"],
              ["vs_temp", "Temp (°C)"],
              ["vs_sato2", "SatO₂ (%)"],
            ] as const
          ).map(([field, label]) => (
            <div key={field} className="space-y-1.5">
              <Label htmlFor={field}>{label}</Label>
              <Input id={field} {...form.register(field)} />
            </div>
          ))}
        </div>
      ),
    },
    textareaStep("initial_physical_exam", "Examen físico inicial"),
    {
      title: "Información adicional progresiva",
      description:
        "Bloques que se revelan en etapas posteriores (interrogatorio dirigido, examen complementario…).",
      content: (
        <ItemListField
          control={form.control}
          name="progressive_information"
          aLabel="Título del bloque"
          bLabel="Contenido"
          addLabel="Añadir bloque de información"
          registerPath={(i, f) => form.register(`progressive_information.${i}.${f}` as const)}
        />
      ),
    },
    {
      title: "Paraclínicos disponibles",
      description: "Se revelan en la etapa 7 (información adicional).",
      content: (
        <ItemListField
          control={form.control}
          name="available_paraclinics"
          aLabel="Paraclínico"
          bLabel="Resultado"
          addLabel="Añadir paraclínico"
          registerPath={(i, f) => form.register(`available_paraclinics.${i}.${f}` as const)}
        />
      ),
    },
    textareaStep("expected_main_diagnosis", "Diagnóstico principal esperado", undefined, 3),
    textareaStep("expected_differentials", "Diagnósticos diferenciales esperados"),
    textareaStep("expected_discriminating_findings", "Hallazgos discriminantes esperados"),
    textareaStep("expected_cognitive_biases", "Sesgos cognitivos esperados"),
    textareaStep(
      "teacher_model_feedback",
      "Retroalimentación modelo",
      "Guía para la IA y referencia para el cierre del caso.",
    ),
    {
      title: "Configuración de etapas fijas",
      description:
        "Las 15 etapas se crearon automáticamente. Ajusta instrucciones, información revelada, respuesta esperada, criterios, pesos y dimensiones en el editor de etapas.",
      content: (
        <div className="space-y-4">
          <ol className="grid gap-1 text-sm sm:grid-cols-2">
            {STAGES.map((s) => (
              <li key={s.key} className="flex gap-2">
                <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">
                  {s.order}.
                </span>
                {s.title}
              </li>
            ))}
          </ol>
          <Button asChild variant="outline">
            <Link href={`/profesor/casos/${caseId}/etapas`}>
              <ListOrdered aria-hidden="true" />
              Abrir editor de etapas
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">
            Guarda el borrador antes de abrir el editor para no perder cambios
            de este asistente.
          </p>
        </div>
      ),
    },
    {
      title: "Vista previa del caso",
      description: "Así verá el estudiante la presentación inicial (etapa 1). El resto se revela progresivamente.",
      content: (
        <Card className="bg-secondary/40">
          <CardHeader>
            <CardTitle className="text-base">{values.title || "Sin título"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="font-medium">Motivo de consulta</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {values.chief_complaint || "—"}
              </p>
            </div>
            <div>
              <p className="font-medium">Enfermedad actual</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {values.present_illness || "—"}
              </p>
            </div>
            <div>
              <p className="font-medium">Antecedentes</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {values.relevant_history || "—"}
              </p>
            </div>
            <div>
              <p className="font-medium">Medicamentos</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{values.medications || "—"}</p>
            </div>
            <div>
              <p className="font-medium">Signos vitales</p>
              <p className="text-muted-foreground">
                FC {values.vs_fc || "—"} · FR {values.vs_fr || "—"} · TA {values.vs_ta || "—"} ·
                T° {values.vs_temp || "—"} · SatO₂ {values.vs_sato2 || "—"}
              </p>
            </div>
            <div>
              <p className="font-medium">Examen físico inicial</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {values.initial_physical_exam || "—"}
              </p>
            </div>
            <Separator />
            <p className="text-xs text-muted-foreground">
              El estudiante no ve el illness script ni los campos «esperados»;
              la información adicional y los paraclínicos se revelan por etapas.
            </p>
          </CardContent>
        </Card>
      ),
    },
    {
      title: "Guardar como borrador o publicar",
      description:
        "Para publicar, los campos obligatorios deben estar completos. El caso tendrá la misma visibilidad que su illness script.",
      content: (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {completeness.map((item) => (
            <li key={String(item.key)} className="flex items-center gap-2 text-sm">
              {item.done ? (
                <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <XCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />
              )}
              <span className={item.done ? "" : "text-muted-foreground"}>{item.label}</span>
            </li>
          ))}
          {missing.length > 0 ? (
            <li className="mt-2 text-sm text-muted-foreground sm:col-span-2">
              Faltan {missing.length} campos para poder publicar.
            </li>
          ) : null}
        </ul>
      ),
    },
  ];

  return (
    <StepWizard
      steps={steps}
      getValues={() => form.getValues()}
      onSaveDraft={(v) => saveCaseDraft(caseId, v)}
      onPublish={(v) => publishCase(caseId, v)}
      publishLabel="Publicar caso"
    />
  );
}
