import type { Metadata } from "next";
import { Activity, BookOpenText, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SummaryCard } from "@/components/shared/summary-card";

export const metadata: Metadata = { title: "Mi panel" };

export default async function StudentDashboardPage() {
  const supabase = await createClient();

  // RLS: el estudiante solo ve sus grupos, actividades asignadas y entregas.
  const [{ count: courses }, { count: openActivities }, { count: completed }] =
    await Promise.all([
      supabase.from("group_students").select("*", { count: "exact", head: true }),
      supabase
        .from("activities")
        .select("*", { count: "exact", head: true })
        .eq("status", "abierta"),
      supabase
        .from("submissions")
        .select("*", { count: "exact", head: true })
        .eq("status", "evaluada"),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mi panel</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tus cursos y actividades de razonamiento clínico.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Mis cursos" value={courses ?? 0} icon={BookOpenText} />
        <SummaryCard
          title="Actividades abiertas"
          value={openActivities ?? 0}
          icon={Activity}
        />
        <SummaryCard
          title="Casos evaluados"
          value={completed ?? 0}
          icon={CheckCircle2}
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Cuando tengas una actividad asignada aparecerá en “Actividades”.
        Resolverás cada caso por etapas y recibirás retroalimentación inmediata
        al enviar cada una.
      </p>
    </div>
  );
}
