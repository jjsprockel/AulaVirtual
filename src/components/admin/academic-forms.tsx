"use client";

/* Formularios de las cuatro entidades académicas. Comparten un GenericForm
   no genérico en tipos (valores como Record<string, string>) porque todos
   los campos son texto o select; cada esquema Zod valida en cliente y la
   Server Action revalida en servidor. */

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import type { z } from "zod";
import {
  saveCourse,
  saveGroup,
  saveInstitution,
  saveProgram,
} from "@/actions/academic";
import {
  courseSchema,
  groupSchema,
  institutionSchema,
  programSchema,
} from "@/lib/validations/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Option } from "@/components/admin/user-form";
import type { ActionResult } from "@/actions/auth";

type Values = Record<string, string>;

interface FieldDef {
  name: string;
  label: string;
  type: "text" | "select";
  options?: Array<{ value: string; label: string }>;
  hint?: string;
}

function GenericForm({
  schema,
  fields,
  defaults,
  submitLabel,
  onSave,
}: {
  schema: z.ZodTypeAny;
  fields: FieldDef[];
  defaults: Values;
  submitLabel: string;
  onSave: (values: Values) => Promise<ActionResult>;
}) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  function onSubmit(values: Values) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await onSave(values);
      if (result?.error) setServerError(result.error);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      {fields.map((field) => {
        const error = form.formState.errors[field.name];
        return (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={field.name}>{field.label}</Label>
            {field.type === "select" ? (
              <Select id={field.name} {...form.register(field.name)}>
                <option value="">Selecciona…</option>
                {field.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            ) : (
              <Input id={field.name} {...form.register(field.name)} aria-invalid={!!error} />
            )}
            {field.hint ? (
              <p className="text-xs text-muted-foreground">{field.hint}</p>
            ) : null}
            {error?.message ? (
              <p className="text-xs text-destructive" role="alert">
                {String(error.message)}
              </p>
            ) : null}
          </div>
        );
      })}

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {submitLabel}
      </Button>
    </form>
  );
}

// --------- Institución ---------
export function InstitutionForm({
  initial,
  id,
}: {
  initial?: { name: string; short_name: string | null };
  id?: string;
}) {
  return (
    <GenericForm
      schema={institutionSchema}
      fields={[
        { name: "name", label: "Nombre de la institución", type: "text" },
        { name: "short_name", label: "Nombre corto (opcional)", type: "text" },
      ]}
      defaults={{ name: initial?.name ?? "", short_name: initial?.short_name ?? "" }}
      submitLabel={id ? "Guardar cambios" : "Crear institución"}
      onSave={(values) => saveInstitution(values, id)}
    />
  );
}

// --------- Programa ---------
export function ProgramForm({
  institutions,
  initial,
  id,
}: {
  institutions: Option[];
  initial?: { name: string; institution_id: string };
  id?: string;
}) {
  return (
    <GenericForm
      schema={programSchema}
      fields={[
        { name: "name", label: "Nombre del programa o facultad", type: "text" },
        {
          name: "institution_id",
          label: "Institución",
          type: "select",
          options: institutions.map((i) => ({ value: i.id, label: i.name })),
        },
      ]}
      defaults={{
        name: initial?.name ?? "",
        institution_id: initial?.institution_id ?? "",
      }}
      submitLabel={id ? "Guardar cambios" : "Crear programa"}
      onSave={(values) => saveProgram(values, id)}
    />
  );
}

// --------- Curso ---------
export function CourseForm({
  programs,
  initial,
  id,
}: {
  programs: Option[];
  initial?: {
    name: string;
    program_id: string;
    formation_level: "semiologia" | "medicina_interna";
  };
  id?: string;
}) {
  return (
    <GenericForm
      schema={courseSchema}
      fields={[
        { name: "name", label: "Nombre del curso", type: "text" },
        {
          name: "program_id",
          label: "Programa",
          type: "select",
          options: programs.map((p) => ({ value: p.id, label: p.name })),
        },
        {
          name: "formation_level",
          label: "Nivel de formación",
          type: "select",
          options: [
            { value: "semiologia", label: "Semiología" },
            { value: "medicina_interna", label: "Medicina interna" },
          ],
          hint: "Define la rúbrica y las adaptaciones de etapas (en semiología no se evalúa tratamiento).",
        },
      ]}
      defaults={{
        name: initial?.name ?? "",
        program_id: initial?.program_id ?? "",
        formation_level: initial?.formation_level ?? "",
      }}
      submitLabel={id ? "Guardar cambios" : "Crear curso"}
      onSave={(values) => saveCourse(values, id)}
    />
  );
}

// --------- Grupo ---------
export function GroupForm({
  courses,
  initial,
  id,
}: {
  courses: Option[];
  initial?: { name: string; course_id: string };
  id?: string;
}) {
  return (
    <GenericForm
      schema={groupSchema}
      fields={[
        { name: "name", label: "Nombre del grupo o cohorte", type: "text" },
        {
          name: "course_id",
          label: "Curso",
          type: "select",
          options: courses.map((c) => ({ value: c.id, label: c.name })),
        },
      ]}
      defaults={{ name: initial?.name ?? "", course_id: initial?.course_id ?? "" }}
      submitLabel={id ? "Guardar cambios" : "Crear grupo"}
      onSave={(values) => saveGroup(values, id)}
    />
  );
}
