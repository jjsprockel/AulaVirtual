import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Rúbricas" };

const LEVEL_LABEL: Record<string, string> = {
  semiologia: "Semiología",
  medicina_interna: "Medicina interna",
};

interface Row {
  id: string;
  name: string;
  formation_level: string | null;
  description: string | null;
  dimensions: { count: number }[];
}

export default async function RubricsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("rubric_templates")
    .select("id, name, formation_level, description, dimensions:rubric_dimensions(count)")
    .eq("is_active", true)
    .order("name")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rúbricas globales"
        description="Escala fija de 4 niveles. Los profesores ajustan los pesos por actividad; aquí se editan las dimensiones y descriptores."
      />

      {!rows || rows.length === 0 ? (
        <EmptyState icon={ListChecks} title="No hay rúbricas activas" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((rubric) => (
            <Card key={rubric.id} className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-base">{rubric.name}</CardTitle>
                <CardDescription className="line-clamp-3">
                  {rubric.description ?? "Sin descripción."}
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant={rubric.formation_level ? "open" : "secondary"}>
                    {rubric.formation_level
                      ? LEVEL_LABEL[rubric.formation_level]
                      : "General"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {rubric.dimensions?.[0]?.count ?? 0} dimensiones
                  </span>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/admin/rubricas/${rubric.id}`}>Editar</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
