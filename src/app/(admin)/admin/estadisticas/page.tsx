import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Estadísticas" };

export default function StatsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Estadísticas globales" />
      <EmptyState
        icon={BarChart3}
        title="Disponible en la fase de resultados"
        text="Aquí verás desempeño global por curso, grupo y dimensión cuando existan evaluaciones."
      />
    </div>
  );
}
