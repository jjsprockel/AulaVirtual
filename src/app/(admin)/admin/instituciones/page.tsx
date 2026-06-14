import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Instituciones" };

interface Row { id: string; name: string; short_name: string | null; is_demo: boolean }

export default async function InstitutionsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("institutions")
    .select("id, name, short_name, is_demo")
    .is("deleted_at", null)
    .order("name")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Instituciones" description="Nivel superior de la estructura académica.">
        <Button asChild>
          <Link href="/admin/instituciones/nueva"><Plus aria-hidden="true" />Nueva institución</Link>
        </Button>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState icon={Building2} title="Aún no hay instituciones" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Nombre corto</TableHead>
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
                    <TableCell className="text-muted-foreground">{row.short_name ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/instituciones/${row.id}/editar`}>Editar</Link>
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
