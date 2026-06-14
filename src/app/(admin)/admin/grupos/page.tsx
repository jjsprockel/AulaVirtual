import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Grupos" };

interface Row {
  id: string;
  name: string;
  is_demo: boolean;
  course: { name: string } | null;
}

export default async function GroupsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("groups")
    .select("id, name, is_demo, course:courses(name)")
    .is("deleted_at", null)
    .order("name")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Grupos y cohortes" description="Los estudiantes se matriculan en grupos de un curso.">
        <Button asChild>
          <Link href="/admin/grupos/nuevo"><Plus aria-hidden="true" />Nuevo grupo</Link>
        </Button>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState icon={FolderKanban} title="Aún no hay grupos" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Grupo</TableHead>
                  <TableHead>Curso</TableHead>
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
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/grupos/${row.id}/editar`}>Editar</Link>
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
