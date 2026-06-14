import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ScrollText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createScript } from "@/actions/scripts";
import { LEVEL_LABEL } from "@/config/stages";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Illness scripts" };

interface Row {
  id: string;
  status: string;
  current_version: number;
  is_demo: boolean;
  author: { full_name: string } | null;
  versions: Array<{ name: string; formation_level: "semiologia" | "medicina_interna" }>;
}

export default async function ScriptsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("illness_scripts")
    .select(
      "id, status, current_version, is_demo, author:profiles!illness_scripts_created_by_fkey(full_name), versions:illness_script_versions(name, formation_level)",
    )
    .is("deleted_at", null)
    .order("version", { referencedTable: "illness_script_versions", ascending: false })
    .limit(1, { referencedTable: "illness_script_versions" })
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Biblioteca de illness scripts"
        description="Visible para todos los profesores. Cada edición de un script publicado crea una versión nueva."
      >
        <form action={createScript}>
          <SubmitButton>
            <Plus aria-hidden="true" />
            Nuevo illness script
          </SubmitButton>
        </form>
      </PageHeader>

      {!rows || rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="La biblioteca está vacía"
          text="Crea el primer illness script con el asistente paso a paso."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Nivel</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Versión</TableHead>
                  <TableHead>Autor</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const latest = row.versions?.[0];
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">
                        {latest?.name || <span className="text-muted-foreground">Sin nombre</span>}
                        {row.is_demo ? <Badge variant="secondary" className="ml-2">DEMO</Badge> : null}
                      </TableCell>
                      <TableCell>
                        {latest ? LEVEL_LABEL[latest.formation_level] : "—"}
                      </TableCell>
                      <TableCell><StatusBadge status={row.status} /></TableCell>
                      <TableCell className="tabular-nums">v{row.current_version}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {row.author?.full_name ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/profesor/illness-scripts/${row.id}`}>Ver</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
