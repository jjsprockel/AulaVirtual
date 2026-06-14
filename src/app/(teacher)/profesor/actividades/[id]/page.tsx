import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertCircle, Archive, CircleStop, Play } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { setActivityStatus } from "@/actions/activities";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";
import { ActivityWeights } from "@/components/teacher/activity-weights";

export const metadata: Metadata = { title: "Actividad" };

interface ActivityRow {
  id: string;
  name: string;
  description: string | null;
  status: "borrador" | "programada" | "abierta" | "cerrada" | "archivada";
  opens_at: string | null;
  closes_at: string | null;
  time_limit_minutes: number | null;
  allow_late_submissions: boolean;
  results_visibility: string;
  is_demo: boolean;
  course: { name: string } | null;
  groups: Array<{ group: { name: string } | null }>;
  cases: Array<{
    case_order: number;
    version: { title: string; version: number; script: { name: string } | null } | null;
  }>;
  weights: Array<{ dimension_id: string; weight: number; dimension: { name: string } | null }>;
}

const fmt = (value: string | null) =>
  value ? format(new Date(value), "d MMM yyyy, HH:mm", { locale: es }) : "Sin definir";

export default async function ActivityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data: activity } = await supabase
    .from("activities")
    .select(
      `id, name, description, status, opens_at, closes_at, time_limit_minutes,
       allow_late_submissions, results_visibility, is_demo,
       course:courses(name),
       groups:activity_groups(group:groups(name)),
       cases:activity_cases(case_order, version:clinical_case_versions(title, version, script:illness_script_versions(name))),
       weights:activity_rubric_weights(dimension_id, weight, dimension:rubric_dimensions(name))`,
    )
    .eq("id", id)
    .maybeSingle<ActivityRow>();

  if (!activity) notFound();

  const editable = activity.status === "borrador";

  return (
    <div className="space-y-6">
      <PageHeader title={activity.name} description={activity.course?.name ?? undefined}>
        <Button asChild variant="outline">
          <a href={`/profesor/actividades/${id}/resultados`}>Ver resultados</a>
        </Button>
        {/* Transiciones de estado (sección 11): cierre manual incluido. */}
        {activity.status === "borrador" || activity.status === "programada" ? (
          <form action={setActivityStatus.bind(null, id, "abierta")}>
            <SubmitButton>
              <Play aria-hidden="true" />
              Abrir ahora
            </SubmitButton>
          </form>
        ) : null}
        {activity.status === "borrador" && activity.opens_at ? (
          <form action={setActivityStatus.bind(null, id, "programada")}>
            <SubmitButton variant="outline">Programar</SubmitButton>
          </form>
        ) : null}
        {activity.status === "abierta" ? (
          <form action={setActivityStatus.bind(null, id, "cerrada")}>
            <SubmitButton variant="outline">
              <CircleStop aria-hidden="true" />
              Cerrar actividad
            </SubmitButton>
          </form>
        ) : null}
        {activity.status === "cerrada" ? (
          <>
            <form action={setActivityStatus.bind(null, id, "abierta")}>
              <SubmitButton variant="outline">Reabrir</SubmitButton>
            </form>
            <form action={setActivityStatus.bind(null, id, "archivada")}>
              <SubmitButton variant="outline">
                <Archive aria-hidden="true" />
                Archivar
              </SubmitButton>
            </form>
          </>
        ) : null}
      </PageHeader>

      {error === "fechas" ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>
            Para programar la actividad define primero una fecha de apertura.
          </AlertDescription>
        </Alert>
      ) : null}
      {error === "estado" ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>No se pudo cambiar el estado. Intenta de nuevo.</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={activity.status} />
        {activity.is_demo ? <Badge variant="secondary">DEMO</Badge> : null}
        {activity.status === "abierta" ? (
          <span className="text-sm text-muted-foreground">
            Los estudiantes de los grupos asignados fueron notificados al abrir.
          </span>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configuración</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {activity.description ? (
              <p className="text-muted-foreground">{activity.description}</p>
            ) : null}
            <p>
              <span className="font-medium">Apertura:</span>{" "}
              <span className="text-muted-foreground">{fmt(activity.opens_at)}</span>
            </p>
            <p>
              <span className="font-medium">Cierre:</span>{" "}
              <span className="text-muted-foreground">{fmt(activity.closes_at)}</span>{" "}
              <span className="text-xs text-muted-foreground">
                (al llegar la fecha, la actividad se cierra automáticamente)
              </span>
            </p>
            <p>
              <span className="font-medium">Tiempo límite por caso:</span>{" "}
              <span className="text-muted-foreground">
                {activity.time_limit_minutes ? `${activity.time_limit_minutes} min` : "Sin límite"}
              </span>
            </p>
            <p>
              <span className="font-medium">Entregas tardías:</span>{" "}
              <span className="text-muted-foreground">
                {activity.allow_late_submissions ? "Permitidas" : "No permitidas"}
              </span>
            </p>
            <p>
              <span className="font-medium">Resultados:</span>{" "}
              <span className="text-muted-foreground">
                {activity.results_visibility === "inmediata"
                  ? "Visibles de inmediato al terminar el caso"
                  : "Visibles al cierre de la actividad"}
              </span>
            </p>
            <p>
              <span className="font-medium">Grupos:</span>{" "}
              <span className="text-muted-foreground">
                {activity.groups.map((g) => g.group?.name).filter(Boolean).join(", ") || "—"}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Casos asignados</CardTitle>
            <CardDescription>Versiones fijas: las ediciones posteriores no afectan esta actividad.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2 text-sm">
              {activity.cases
                .sort((a, b) => a.case_order - b.case_order)
                .map((c, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">
                      {c.case_order}.
                    </span>
                    <span>
                      <span className="font-medium">{c.version?.title ?? "—"}</span>{" "}
                      <span className="text-muted-foreground">
                        (v{c.version?.version}) · {c.version?.script?.name ?? "—"}
                      </span>
                    </span>
                  </li>
                ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pesos de la rúbrica</CardTitle>
          <CardDescription>
            Al crear la actividad todas las dimensiones pesan igual; ajústalos
            mientras la actividad esté en borrador.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activity.weights.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Esta actividad no tiene rúbrica asociada.
            </p>
          ) : (
            <ActivityWeights
              activityId={id}
              editable={editable}
              rows={activity.weights.map((w) => ({
                dimension_id: w.dimension_id,
                name: w.dimension?.name ?? "—",
                weight: Number(w.weight),
              }))}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
