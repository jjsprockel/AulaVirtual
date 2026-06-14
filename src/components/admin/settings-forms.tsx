"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createLimit,
  saveGeminiKey,
  saveSystemSettings,
} from "@/actions/settings";
import {
  geminiKeySchema,
  limitCreateSchema,
  systemSettingsSchema,
  type LimitCreateInput,
  type SystemSettingsInput,
} from "@/lib/validations/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Option } from "@/components/admin/user-form";

// ---------- Parámetros generales ----------
export function SystemSettingsForm({ initial }: { initial: SystemSettingsInput }) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<SystemSettingsInput>({
    resolver: zodResolver(systemSettingsSchema),
    defaultValues: initial,
  });

  function onSubmit(values: SystemSettingsInput) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await saveSystemSettings(values);
      if (result.error) setServerError(result.error);
      if (result.success) toast.success(result.success);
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
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="low_performance_threshold">Umbral de bajo desempeño (%)</Label>
          <Input
            id="low_performance_threshold"
            type="number"
            min="0"
            max="100"
            {...form.register("low_performance_threshold")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="activity_closing_warning_hours">Aviso de cierre (horas antes)</Label>
          <Input
            id="activity_closing_warning_hours"
            type="number"
            min="1"
            {...form.register("activity_closing_warning_hours")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="llm_max_retries">Reintentos máximos del LLM</Label>
          <Input id="llm_max_retries" type="number" min="0" max="5" {...form.register("llm_max_retries")} />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Guardar parámetros
      </Button>
    </form>
  );
}

// ---------- Clave de Gemini ----------
export function GeminiKeyForm() {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<{ api_key: string }>({
    resolver: zodResolver(geminiKeySchema),
    defaultValues: { api_key: "" },
  });

  function onSubmit(values: { api_key: string }) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await saveGeminiKey(values);
      if (result.error) setServerError(result.error);
      if (result.success) {
        toast.success(result.success);
        form.reset();
      }
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="api_key">Nueva clave de la API</Label>
        <Input
          id="api_key"
          type="password"
          autoComplete="off"
          placeholder="AIza…"
          {...form.register("api_key")}
        />
        <p className="text-xs text-muted-foreground">
          La clave se guarda en el servidor y nunca se muestra de vuelta. La
          variable de entorno GEMINI_API_KEY tiene prioridad sobre este valor.
        </p>
        {form.formState.errors.api_key ? (
          <p className="text-xs text-destructive" role="alert">
            {form.formState.errors.api_key.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Guardar clave
      </Button>
    </form>
  );
}

// ---------- Crear límite de consumo ----------
export function LimitCreateForm({
  users,
  courses,
  activities,
}: {
  users: Option[];
  courses: Option[];
  activities: Option[];
}) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<LimitCreateInput>({
    resolver: zodResolver(limitCreateSchema),
    defaultValues: { scope: "usuario", scope_id: "", period: "mensual", max_calls: 100 },
  });

  const scope = form.watch("scope");
  const targets =
    scope === "usuario" ? users : scope === "curso" ? courses : activities;

  function onSubmit(values: LimitCreateInput) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await createLimit(values);
      if (result.error) setServerError(result.error);
      if (result.success) {
        toast.success(result.success);
        form.reset();
      }
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="scope">Alcance</Label>
          <Select id="scope" {...form.register("scope")}>
            <option value="usuario">Por usuario</option>
            <option value="curso">Por curso</option>
            <option value="actividad">Por actividad</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="scope_id">Objetivo</Label>
          <Select id="scope_id" {...form.register("scope_id")}>
            <option value="">Por defecto (todos)</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="period">Periodo</Label>
          <Select id="period" {...form.register("period")}>
            <option value="diario">Diario</option>
            <option value="mensual">Mensual</option>
            <option value="total">Total</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="max_calls">Llamadas máximas</Label>
          <Input id="max_calls" type="number" min="0" {...form.register("max_calls")} />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Crear límite
      </Button>
    </form>
  );
}
