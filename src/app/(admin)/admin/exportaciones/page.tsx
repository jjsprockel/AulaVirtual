import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileDown, FlaskConical } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

export const metadata: Metadata = { title: "Exportaciones" };

interface Row {
  id: string;
  name: string;
  status: string;
  course: { name: string } | null;
}

export default async function AdminExportsPage() {
  const supabase = await createClient();
  const { data: activities } = await supabase
    .from("activities")
    .select("id, name, status, course:courses(name)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Exportaciones" description="Exporta resultados por actividad y datos anonimizados para investigación." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="size-4" aria-hidden="true" />
            Datos anonimizados para investigación educativa
          </CardTitle>
          <CardDescription>
            Sin nombre, correo ni código institucional. Incluye un ID anónimo
            derivado por hash, dimensión, puntaje, tipo de caso y dificultad.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-1.5">
            {["csv", "excel", "json"].map((format) => (
              <Button key={format} asChild variant="outline" size="sm">
                <a href={`/api/exportaciones?kind=datos_anonimizados&format=${format}`} download>
                  <Download aria-hidden="true" />
                  {format.toUpperCase()}
                </a>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resultados por actividad</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!activities || activities.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={FileDown} title="No hay actividades" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Exportar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activities.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell className="text-muted-foreground">{a.course?.name ?? "—"}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {["csv", "excel", "json"].map((format) => (
                          <Button key={format} asChild variant="ghost" size="sm">
                            <a href={`/api/exportaciones?activity=${a.id}&kind=calificaciones_estudiante&format=${format}`} download>
                              {format.toUpperCase()}
                            </a>
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
