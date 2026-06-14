"use client";

import * as React from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowDown, ArrowUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { saveRubric } from "@/actions/rubrics";
import { rubricSaveSchema, type RubricSaveInput } from "@/lib/validations/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const LEVELS = [
  { key: "insuficiente", label: "1 · Insuficiente" },
  { key: "basico", label: "2 · Básico" },
  { key: "adecuado", label: "3 · Adecuado" },
  { key: "excelente", label: "4 · Excelente" },
] as const;

export function RubricEditor({ initial }: { initial: RubricSaveInput }) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  const form = useForm<RubricSaveInput>({
    resolver: zodResolver(rubricSaveSchema),
    defaultValues: initial,
  });

  const { fields, append, move } = useFieldArray({
    control: form.control,
    name: "dimensions",
  });

  function onSubmit(values: RubricSaveInput) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await saveRubric(values);
      if (result.error) setServerError(result.error);
      if (result.success) toast.success(result.success);
    });
  }

  const err = form.formState.errors;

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
          <CardTitle className="text-base">Descripción</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea rows={2} {...form.register("description")} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Descriptores de los 4 niveles</CardTitle>
          <CardDescription>
            La escala es fija (1 a 4); aquí editas cómo se describe cada nivel.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {LEVELS.map((level) => (
            <div key={level.key} className="space-y-1.5">
              <Label htmlFor={`lvl-${level.key}`}>{level.label}</Label>
              <Textarea
                id={`lvl-${level.key}`}
                rows={3}
                {...form.register(`level_descriptors.${level.key}`)}
              />
              {err.level_descriptors?.[level.key] ? (
                <p className="text-xs text-destructive" role="alert">
                  {err.level_descriptors[level.key]?.message}
                </p>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dimensiones</CardTitle>
          <CardDescription>
            El peso por defecto se aplica cuando el profesor no configura pesos
            propios en la actividad. Desactivar una dimensión la oculta de
            nuevas actividades sin afectar evaluaciones previas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.id} className="space-y-3">
              {index > 0 ? <Separator /> : null}
              <div className="grid gap-3 md:grid-cols-[1fr_8rem_7rem_auto]">
                <div className="space-y-1.5">
                  <Label htmlFor={`dim-name-${index}`}>Nombre</Label>
                  <Input id={`dim-name-${index}`} {...form.register(`dimensions.${index}.name`)} />
                  {err.dimensions?.[index]?.name ? (
                    <p className="text-xs text-destructive" role="alert">
                      {err.dimensions[index]?.name?.message}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`dim-weight-${index}`}>Peso</Label>
                  <Input
                    id={`dim-weight-${index}`}
                    type="number"
                    step="0.5"
                    min="0"
                    {...form.register(`dimensions.${index}.default_weight`)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="block">Activa</Label>
                  <label className="flex h-9 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      {...form.register(`dimensions.${index}.is_active`)}
                    />
                    Sí
                  </label>
                </div>
                <div className="flex items-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Subir dimensión"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Bajar dimensión"
                    disabled={index === fields.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`dim-desc-${index}`}>Descripción</Label>
                <Textarea
                  id={`dim-desc-${index}`}
                  rows={2}
                  {...form.register(`dimensions.${index}.description`)}
                />
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              append({ name: "", description: "", default_weight: 1, is_active: true })
            }
          >
            <Plus aria-hidden="true" />
            Añadir dimensión
          </Button>
        </CardContent>
      </Card>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Guardar rúbrica
      </Button>
    </form>
  );
}
