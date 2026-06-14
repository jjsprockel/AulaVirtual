import type { Metadata } from "next";
import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { deleteLimit, toggleLimit } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import {
  GeminiKeyForm,
  LimitCreateForm,
  SystemSettingsForm,
} from "@/components/admin/settings-forms";
import type { Option } from "@/components/admin/user-form";
import type { SystemSettingsInput } from "@/lib/validations/admin";

export const metadata: Metadata = { title: "Configuración" };

const SCOPE_LABEL: Record<string, string> = {
  usuario: "Usuario",
  curso: "Curso",
  actividad: "Actividad",
};
const PERIOD_LABEL: Record<string, string> = {
  diario: "Diario",
  mensual: "Mensual",
  total: "Total",
};

interface LimitRow {
  id: string;
  scope: string;
  scope_id: string | null;
  period: string;
  max_calls: number;
  is_active: boolean;
}

function settingNumber(
  settings: Array<{ key: string; value: unknown }> | null,
  key: string,
  fallback: number,
): number {
  const raw = settings?.find((s) => s.key === key)?.value;
  const num = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

export default async function SettingsPage() {
  const supabase = await createClient();

  const [
    { data: settings },
    { data: limits },
    { data: users },
    { data: courses },
    { data: activities },
  ] = await Promise.all([
    supabase.from("system_settings").select("key, value"),
    supabase
      .from("consumption_limits")
      .select("id, scope, scope_id, period, max_calls, is_active")
      .order("scope")
      .returns<LimitRow[]>(),
    supabase.from("profiles").select("id, full_name").eq("status", "activo").order("full_name"),
    supabase.from("courses").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
    supabase.from("activities").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
  ]);

  // Estado de Gemini: la clave NUNCA viaja al cliente; solo un booleano.
  const envKeyConfigured = Boolean(process.env.GEMINI_API_KEY);
  const dbKeyConfigured = Boolean(
    settings?.find((s) => s.key === "gemini_api_key")?.value,
  );
  const keyConfigured = envKeyConfigured || dbKeyConfigured;
  const dbModel = settings?.find((s) => s.key === "gemini_model")?.value;
  const model =
    process.env.GEMINI_MODEL ??
    (typeof dbModel === "string" && dbModel ? dbModel : "no definido");

  const initialSettings: SystemSettingsInput = {
    low_performance_threshold: settingNumber(settings, "low_performance_threshold", 50),
    activity_closing_warning_hours: settingNumber(settings, "activity_closing_warning_hours", 24),
    llm_max_retries: settingNumber(settings, "llm_max_retries", 2),
  };

  const userOptions: Option[] = (users ?? []).map((u) => ({
    id: u.id as string,
    name: u.full_name as string,
  }));

  const targetName = (row: LimitRow): string => {
    if (!row.scope_id) return "Por defecto (todos)";
    const pool =
      row.scope === "usuario" ? userOptions : row.scope === "curso" ? courses ?? [] : activities ?? [];
    return pool.find((o) => o.id === row.scope_id)?.name ?? "—";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración del sistema"
        description="API de Gemini, parámetros de evaluación y límites de consumo."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">API de Gemini</CardTitle>
          <CardDescription>
            El modelo se define en configuración interna (variable de entorno
            GEMINI_MODEL), sin selector en la interfaz. El modelo usado queda
            registrado en cada evaluación.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-2">
              {keyConfigured ? (
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <XCircle className="size-4 text-destructive" aria-hidden="true" />
              )}
              Clave de API:{" "}
              <Badge variant={keyConfigured ? "open" : "danger"}>
                {keyConfigured ? "Configurada" : "Sin configurar"}
              </Badge>
              {envKeyConfigured ? (
                <span className="text-xs text-muted-foreground">(variable de entorno)</span>
              ) : dbKeyConfigured ? (
                <span className="text-xs text-muted-foreground">(guardada por el administrador)</span>
              ) : null}
            </span>
            <span className="flex items-center gap-2">
              <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
              Modelo activo: <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{model}</code>
            </span>
          </div>
          <GeminiKeyForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parámetros de evaluación</CardTitle>
        </CardHeader>
        <CardContent>
          <SystemSettingsForm initial={initialSettings} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Límites de consumo del LLM</CardTitle>
          <CardDescription>
            Antes de cada evaluación se valida el límite aplicable. Si se
            supera, la evaluación se bloquea sin perder la respuesta del
            estudiante.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <LimitCreateForm
            users={userOptions}
            courses={courses ?? []}
            activities={activities ?? []}
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Alcance</TableHead>
                <TableHead>Objetivo</TableHead>
                <TableHead>Periodo</TableHead>
                <TableHead className="text-right">Llamadas máx.</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(limits ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{SCOPE_LABEL[row.scope] ?? row.scope}</TableCell>
                  <TableCell className="text-muted-foreground">{targetName(row)}</TableCell>
                  <TableCell>{PERIOD_LABEL[row.period] ?? row.period}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.max_calls}</TableCell>
                  <TableCell>
                    <Badge variant={row.is_active ? "open" : "closed"}>
                      {row.is_active ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <form action={toggleLimit.bind(null, row.id)}>
                        <SubmitButton variant="ghost" size="sm">
                          {row.is_active ? "Desactivar" : "Activar"}
                        </SubmitButton>
                      </form>
                      <form action={deleteLimit.bind(null, row.id)}>
                        <SubmitButton variant="ghost" size="sm">Eliminar</SubmitButton>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {(limits ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No hay límites configurados.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
