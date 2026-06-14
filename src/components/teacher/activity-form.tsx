"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import { createActivity } from "@/actions/activities";
import type { ActivityInput } from "@/lib/validations/teacher";
import { DIFFICULTY_LABEL, LEVEL_LABEL } from "@/config/stages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface CourseOption {
  id: string;
  name: string;
  formation_level: "semiologia" | "medicina_interna";
}
export interface GroupOption {
  id: string;
  name: string;
  course_id: string;
}
export interface CaseOption {
  versionId: string;
  title: string;
  scriptName: string;
  difficulty: string;
  formation_level: "semiologia" | "medicina_interna";
}

type FormValues = Omit<ActivityInput, "time_limit_minutes"> & {
  time_limit_minutes: string;
};

export function ActivityForm({
  courses,
  groups,
  cases,
}: {
  courses: CourseOption[];
  groups: GroupOption[];
  cases: CaseOption[];
}) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  const form = useForm<FormValues>({
    defaultValues: {
      name: "",
      description: "",
      course_id: "",
      group_ids: [],
      case_version_ids: [],
      opens_at: "",
      closes_at: "",
      time_limit_minutes: "",
      allow_late_submissions: false,
      results_visibility: "inmediata",
    },
  });

  const courseId = form.watch("course_id");
  const course = courses.find((c) => c.id === courseId);
  const courseGroups = groups.filter((g) => g.course_id === courseId);
  const courseCases = cases.filter(
    (c) => !course || c.formation_level === course.formation_level,
  );

  function onSubmit(values: FormValues) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await createActivity({
        ...values,
        time_limit_minutes: values.time_limit_minutes
          ? Number(values.time_limit_minutes)
          : undefined,
      });
      if (result?.error) setServerError(result.error);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos de la actividad</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" {...form.register("name")} placeholder="p. ej. Abordaje de la disnea" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">Descripción (opcional)</Label>
            <Textarea id="description" rows={2} {...form.register("description")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="course_id">Curso</Label>
            <Select id="course_id" {...form.register("course_id")}>
              <option value="">Selecciona…</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {LEVEL_LABEL[c.formation_level]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="results_visibility">Visibilidad de resultados</Label>
            <Select id="results_visibility" {...form.register("results_visibility")}>
              <option value="inmediata">Inmediata al terminar el caso</option>
              <option value="al_cierre">Al cierre de la actividad</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Grupos destino</CardTitle>
          <CardDescription>Grupos del curso seleccionado.</CardDescription>
        </CardHeader>
        <CardContent>
          {!courseId ? (
            <p className="text-sm text-muted-foreground">Selecciona primero un curso.</p>
          ) : courseGroups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Este curso no tiene grupos.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {courseGroups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    value={g.id}
                    className="size-4 accent-primary"
                    {...form.register("group_ids")}
                  />
                  {g.name}
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Casos asignados</CardTitle>
          <CardDescription>
            Casos publicados del nivel del curso. Cada actividad fija la versión
            exacta del caso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {courseCases.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay casos publicados para este nivel todavía.
            </p>
          ) : (
            <div className="grid gap-2">
              {courseCases.map((c) => (
                <label
                  key={c.versionId}
                  className="flex items-start gap-2 rounded-md border p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    value={c.versionId}
                    className="mt-0.5 size-4 accent-primary"
                    {...form.register("case_version_ids")}
                  />
                  <span>
                    <span className="font-medium">{c.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.scriptName} · {DIFFICULTY_LABEL[c.difficulty] ?? c.difficulty}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fechas y reglas</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="opens_at">Fecha de apertura</Label>
            <Input id="opens_at" type="datetime-local" {...form.register("opens_at")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="closes_at">Fecha de cierre</Label>
            <Input id="closes_at" type="datetime-local" {...form.register("closes_at")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="time_limit_minutes">Tiempo límite por caso (min, opcional)</Label>
            <Input
              id="time_limit_minutes"
              type="number"
              min="0"
              {...form.register("time_limit_minutes")}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-3">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...form.register("allow_late_submissions")}
            />
            Permitir entregas tardías
          </label>
        </CardContent>
      </Card>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Crear actividad (queda en borrador)
      </Button>
    </form>
  );
}
