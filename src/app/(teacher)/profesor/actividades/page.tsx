import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Plus } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

export const metadata: Metadata = { title: "Actividades" };

interface Row {
  id: string;
  name: string;
  status: string;
  opens_at: string | null;
  closes_at: string | null;
  is_demo: boolean;
  course: { name: string } | null;
  cases: Array<{ count: number }>;
}

const fmt = (value: string | null) =>
  value ? format(new Date(value), "d MMM yyyy, HH:mm", { locale: es }) : "—";

export default async function ActivitiesPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("activities")
    .select("id, name, status, opens_at, closes_at, is_demo, course:courses(name), cases:activity_cases(count)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Actividades"
        description="Asigna casos de tus illness scripts a los grupos de tus cursos."
      >
        <Button asChild>
          <Link href="/profesor/actividades/nueva">
            <Plus aria-hidden="true" />
            Nueva actividad
          </Link>
        </Button>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Aún no hay actividades"
          text="Crea una actividad para asignar casos a un grupo."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead>Casos</TableHead>
                  <TableHead>Apertura</TableHead>
                  <TableHead>Cierre</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.name}
                      {row.is_demo ? <Badge variant="secondary" className="ml-2">DEMO</Badge> : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{row.course?.name ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{row.cases?.[0]?.count ?? 0}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fmt(row.opens_at)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fmt(row.closes_at)}</TableCell>
                    <TableCell><StatusBadge status={row.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/profesor/actividades/${row.id}`}>Ver</Link>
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
