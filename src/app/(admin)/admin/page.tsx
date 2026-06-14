import type { Metadata } from "next";
import { Activity, BookOpenText, ScrollText, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SummaryCard } from "@/components/shared/summary-card";

export const metadata: Metadata = { title: "Panel de administración" };

async function countRows(table: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true });
  return count ?? 0;
}

export default async function AdminDashboardPage() {
  const [users, courses, scripts, activities] = await Promise.all([
    countRows("profiles"),
    countRows("courses"),
    countRows("illness_scripts"),
    countRows("activities"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Panel de administración</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Resumen general de la plataforma.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Usuarios" value={users} icon={Users} />
        <SummaryCard title="Cursos" value={courses} icon={BookOpenText} />
        <SummaryCard title="Illness scripts" value={scripts} icon={ScrollText} />
        <SummaryCard title="Actividades" value={activities} icon={Activity} />
      </div>

      <p className="text-sm text-muted-foreground">
        Usa el menú lateral para gestionar usuarios, estructura académica,
        rúbricas y la configuración del sistema. Estas secciones se habilitan
        en la fase de administración.
      </p>
    </div>
  );
}
