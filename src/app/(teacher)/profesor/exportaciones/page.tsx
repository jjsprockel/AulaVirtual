import type { Metadata } from "next";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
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

export default async function TeacherExportsPage() {
  const supabase = await createClient();
  const { data: activities } = await supabase
    .from("activities")
    .select("id, name, status, course:courses(name)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exportaciones"
        description="Selecciona una actividad para exportar sus resultados (CSV, Excel o JSON) y generar PDF individual."
      />
      {!activities || activities.length === 0 ? (
        <EmptyState icon={FileDown} title="No tienes actividades para exportar" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activities.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell className="text-muted-foreground">{a.course?.name ?? "—"}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/profesor/actividades/${a.id}/resultados`}>
                          Resultados y exportación
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
