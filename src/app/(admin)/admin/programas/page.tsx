import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Programas" };

interface Row {
  id: string;
  name: string;
  is_demo: boolean;
  institution: { name: string } | null;
}

export default async function ProgramsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("programs")
    .select("id, name, is_demo, institution:institutions(name)")
    .is("deleted_at", null)
    .order("name")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Programas" description="Programas o facultades de cada institución.">
        <Button asChild>
          <Link href="/admin/programas/nuevo"><Plus aria-hidden="true" />Nuevo programa</Link>
        </Button>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState icon={GraduationCap} title="Aún no hay programas" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Programa</TableHead>
                  <TableHead>Institución</TableHead>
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
                    <TableCell className="text-muted-foreground">{row.institution?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/programas/${row.id}/editar`}>Editar</Link>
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
