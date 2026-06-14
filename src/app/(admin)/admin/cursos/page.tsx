import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Cursos" };

const LEVEL_LABEL: Record<string, string> = {
  semiologia: "Semiología",
  medicina_interna: "Medicina interna",
};

interface Row {
  id: string;
  name: string;
  formation_level: string;
  is_demo: boolean;
  program: { name: string } | null;
}

export default async function CoursesPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("courses")
    .select("id, name, formation_level, is_demo, program:programs(name)")
    .is("deleted_at", null)
    .order("name")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Cursos" description="Cada curso pertenece a un programa y tiene un nivel de formación.">
        <Button asChild>
          <Link href="/admin/cursos/nuevo"><Plus aria-hidden="true" />Nuevo curso</Link>
        </Button>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState icon={BookOpenText} title="Aún no hay cursos" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Curso</TableHead>
                  <TableHead>Programa</TableHead>
                  <TableHead>Nivel</TableHead>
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
                    <TableCell className="text-muted-foreground">{row.program?.name ?? "—"}</TableCell>
                    <TableCell>{LEVEL_LABEL[row.formation_level] ?? row.formation_level}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/cursos/${row.id}/editar`}>Editar</Link>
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
