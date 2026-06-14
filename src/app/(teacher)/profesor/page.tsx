import type { Metadata } from "next";
import { Activity, BookOpenText, ScrollText, Stethoscope } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SummaryCard } from "@/components/shared/summary-card";

export const metadata: Metadata = { title: "Panel del profesor" };

export default async function TeacherDashboardPage() {
  const supabase = await createClient();

  // RLS limita cada consulta a lo que el profesor puede ver.
  const [{ count: courses }, { count: scripts }, { count: cases }, { count: activities }] =
    await Promise.all([
      supabase.from("course_teachers").select("*", { count: "exact", head: true }),
      supabase.from("illness_scripts").select("*", { count: "exact", head: true }),
      supabase.from("clinical_cases").select("*", { count: "exact", head: true }),
      supabase
        .from("activities")
        .select("*", { count: "exact", head: true })
        .eq("status", "abierta"),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Panel del profesor</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tus cursos, biblioteca de illness scripts y actividades en curso.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Mis cursos" value={courses ?? 0} icon={BookOpenText} />
        <SummaryCard
          title="Illness scripts"
          value={scripts ?? 0}
          icon={ScrollText}
          hint="Biblioteca compartida entre profesores"
        />
        <SummaryCard title="Casos clínicos" value={cases ?? 0} icon={Stethoscope} />
        <SummaryCard
          title="Actividades abiertas"
          value={activities ?? 0}
          icon={Activity}
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Desde el menú lateral podrás crear illness scripts y casos mediante
        asistentes paso a paso, y asignarlos como actividades a tus grupos.
        Estas secciones se habilitan en la fase de docencia.
      </p>
    </div>
  );
}
