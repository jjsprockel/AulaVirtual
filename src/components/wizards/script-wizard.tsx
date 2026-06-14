"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { CheckCircle2, XCircle } from "lucide-react";
import { publishScript, saveScriptDraft } from "@/actions/scripts";
import {
  scriptFieldKeys,
  type ScriptDraftInput,
} from "@/lib/validations/teacher";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { StepWizard, type WizardStep } from "@/components/wizards/step-wizard";

const FIELD_LABEL: Record<(typeof scriptFieldKeys)[number], string> = {
  name: "Nombre del illness script",
  formation_level: "Nivel de formación",
  teaching_objective: "Objetivo docente",
  clinical_context: "Contexto clínico típico",
  predisposing_factors: "Factores predisponentes",
  pathophysiology: "Fisiopatología esencial",
  frequent_manifestations: "Manifestaciones clínicas frecuentes",
  key_semiologic_findings: "Hallazgos semiológicos clave",
  discriminating_findings: "Hallazgos discriminantes",
  probability_reducing_findings: "Hallazgos que disminuyen la probabilidad",
  priority_differentials: "Diagnósticos diferenciales prioritarios",
  model_problem_representation: "Representación del problema modelo",
  frequent_cognitive_errors: "Errores cognitivos frecuentes",
  guiding_questions: "Preguntas orientadoras",
};

export function ScriptWizard({
  scriptId,
  initial,
}: {
  scriptId: string;
  initial: ScriptDraftInput;
}) {
  const form = useForm<ScriptDraftInput>({ defaultValues: initial });
  const values = form.watch();

  const textareaStep = (
    field: (typeof scriptFieldKeys)[number],
    description?: string,
  ): WizardStep => ({
    title: FIELD_LABEL[field],
    description,
    content: (
      <div className="space-y-1.5">
        <Label htmlFor={field}>{FIELD_LABEL[field]}</Label>
        <Textarea id={field} rows={6} {...form.register(field)} />
      </div>
    ),
  });

  const completeness = scriptFieldKeys.map((key) => ({
    key,
    label: FIELD_LABEL[key],
    done: Boolean(String(values[key] ?? "").trim()),
  }));
  const missing = completeness.filter((c) => !c.done);

  const steps: WizardStep[] = [
    {
      title: "Datos generales",
      description: "El nombre identifica el script en la biblioteca compartida.",
      content: (
        <div className="max-w-md space-y-1.5">
          <Label htmlFor="name">Nombre del illness script</Label>
          <Input id="name" {...form.register("name")} placeholder="p. ej. Insuficiencia cardiaca" />
        </div>
      ),
    },
    {
      title: "Objetivo docente y nivel",
      content: (
        <div className="space-y-4">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="formation_level">Nivel de formación</Label>
            <Select id="formation_level" {...form.register("formation_level")}>
              <option value="semiologia">Semiología</option>
              <option value="medicina_interna">Medicina interna</option>
            </Select>
            <p className="text-xs text-muted-foreground">
              Define la rúbrica aplicable y la adaptación de la etapa 12 de los
              casos (en semiología no se evalúa tratamiento).
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="teaching_objective">Objetivo docente</Label>
            <Textarea id="teaching_objective" rows={4} {...form.register("teaching_objective")} />
          </div>
        </div>
      ),
    },
    textareaStep("clinical_context"),
    textareaStep("predisposing_factors"),
    textareaStep("pathophysiology"),
    textareaStep("frequent_manifestations"),
    textareaStep("key_semiologic_findings"),
    textareaStep("discriminating_findings"),
    textareaStep(
      "probability_reducing_findings",
      "Hallazgos cuya presencia hace menos probable este diagnóstico.",
    ),
    textareaStep("priority_differentials"),
    textareaStep(
      "model_problem_representation",
      "La síntesis del caso típico en una o dos frases con calificadores semánticos.",
    ),
    textareaStep("frequent_cognitive_errors"),
    textareaStep("guiding_questions"),
    {
      title: "Vista previa",
      description: "Así verán el script los demás profesores de la plataforma.",
      content: (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">{values.name || "Sin nombre"}</h2>
            <p className="text-sm text-muted-foreground">
              {values.formation_level === "semiologia" ? "Semiología" : "Medicina interna"}
            </p>
          </div>
          <Separator />
          {scriptFieldKeys
            .filter((k) => k !== "name" && k !== "formation_level")
            .map((key) => (
              <div key={key}>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {FIELD_LABEL[key]}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {String(values[key] ?? "").trim() || (
                    <span className="text-muted-foreground">— sin completar —</span>
                  )}
                </p>
              </div>
            ))}
        </div>
      ),
    },
    {
      title: "Guardar como borrador o publicar",
      description:
        "Para publicar, todos los campos son obligatorios. Los profesores de toda la plataforma podrán verlo y crear casos a partir de él.",
      content: (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {completeness.map((item) => (
            <li key={item.key} className="flex items-center gap-2 text-sm">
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
              Faltan {missing.length} campos para poder publicar. Puedes guardar
              el borrador y continuar después.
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
      onSaveDraft={(v) => saveScriptDraft(scriptId, v)}
      onPublish={(v) => publishScript(scriptId, v)}
      publishLabel="Publicar illness script"
    />
  );
}
