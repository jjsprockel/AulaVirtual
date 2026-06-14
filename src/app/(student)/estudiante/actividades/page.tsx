import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

export const metadata: Metadata = { title: "Actividades" };

interface ActivityRow {
  id: string;
  name: string;
  status: string;
  closes_at: string | null;
  course: { name: string } | null;
  cases: Array<{ count: number }>;
}

const fmt = (v: string | null) =>
  v ? format(new Date(v), "d MMM yyyy, HH:mm", { locale: es }) : null;

export default async function StudentActivitiesPage() {
  const supabase = await createClient();

  // RLS: solo actividades asignadas a sus grupos y no borradores.
  const { data: activities } = await supabase
    .from("activities")
    .select("id, name, status, closes_at, course:courses(name), cases:activity_cases(count)")
    .in("status", ["abierta", "cerrada"])
    .order("closes_at", { ascending: true, nullsFirst: false })
    .returns<ActivityRow[]>();

  // Entregas evaluadas del estudiante para marcar progreso.
  const { data: submissions } = await supabase
    .from("submissions")
    .select("status, activity_case:activity_cases(activity_id)");

  const evaluatedByActivity = new Map<string, number>();
  for (const s of submissions ?? []) {
    const activityId = (s.activity_case as unknown as { activity_id: string } | null)?.activity_id;
    if (activityId && s.status === "evaluada") {
      evaluatedByActivity.set(activityId, (evaluatedByActivity.get(activityId) ?? 0) + 1);
    }
  }

  const open = (activities ?? []).filter((a) => a.status === "abierta");
  const closed = (activities ?? []).filter((a) => a.status === "cerrada");

  const renderCard = (activity: ActivityRow) => {
    const total = activity.cases?.[0]?.count ?? 0;
    const done = evaluatedByActivity.get(activity.id) ?? 0;
    return (
      <Card key={activity.id}>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{activity.name}</CardTitle>
            <StatusBadge status={activity.status} />
          </div>
          <p className="text-sm text-muted-foreground">{activity.course?.name ?? "—"}</p>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-2">
          <div className="text-sm text-muted-foreground">
            <p>
              {done} de {total} {total === 1 ? "caso" : "casos"} evaluados
            </p>
            {fmt(activity.closes_at) ? <p>Cierra: {fmt(activity.closes_at)}</p> : null}
          </div>
          <Button asChild variant={activity.status === "abierta" ? "default" : "outline"} size="sm">
            <Link href={`/estudiante/actividades/${activity.id}`}>
              {activity.status === "abierta" ? "Resolver" : "Ver"}
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <PageHeader title="Actividades pendientes" description="Casos por resolver en tus cursos." />
        {open.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No tienes actividades abiertas" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">{open.map(renderCard)}</div>
        )}
      </div>

      {closed.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Actividades completadas o cerradas</h2>
          <div className="grid gap-4 sm:grid-cols-2">{closed.map(renderCard)}</div>
        </div>
      ) : null}
    </div>
  );
}
