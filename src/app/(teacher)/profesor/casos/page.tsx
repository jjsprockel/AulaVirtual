import type { Metadata } from "next";
import Link from "next/link";
import { Copy, Plus, Stethoscope } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { duplicateCase } from "@/actions/cases";
import { CASE_TYPE_LABEL, DIFFICULTY_LABEL } from "@/config/stages";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Casos clínicos" };

interface CaseRow {
  id: string;
  status: string;
  current_version: number;
  is_demo: boolean;
  illness_script_id: string;
  versions: Array<{ title: string; difficulty: string; case_type: string }>;
}

export default async function CasesPage() {
  const supabase = await createClient();

  const [{ data: cases }, { data: scripts }] = await Promise.all([
    supabase
      .from("clinical_cases")
      .select(
        "id, status, current_version, is_demo, illness_script_id, versions:clinical_case_versions(title, difficulty, case_type)",
      )
      .is("deleted_at", null)
      .order("version", { referencedTable: "clinical_case_versions", ascending: false })
      .limit(1, { referencedTable: "clinical_case_versions" })
      .order("created_at", { ascending: false })
      .returns<CaseRow[]>(),
    supabase
      .from("illness_script_versions")
      .select("illness_script_id, name, version")
      .order("version", { ascending: false }),
  ]);

  // Nombre del script: la versión más reciente de cada cabecera.
  const scriptName = new Map<string, string>();
  for (const v of scripts ?? []) {
    if (!scriptName.has(v.illness_script_id as string)) {
      scriptName.set(v.illness_script_id as string, (v.name as string) || "Sin nombre");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banco de casos clínicos"
        description="Casos ficticios asociados a illness scripts. Duplica un caso para adaptarlo a otra actividad."
      >
        <Button asChild>
          <Link href="/profesor/casos/nuevo">
            <Plus aria-hidden="true" />
            Nuevo caso
          </Link>
        </Button>
      </PageHeader>

      {!cases || cases.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="Aún no hay casos"
          text="Crea el primero a partir de un illness script publicado."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título</TableHead>
                  <TableHead>Illness script</TableHead>
                  <TableHead>Dificultad</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cases.map((row) => {
                  const latest = row.versions?.[0];
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">
                        {latest?.title || <span className="text-muted-foreground">Sin título</span>}
                        {row.is_demo ? <Badge variant="secondary" className="ml-2">DEMO</Badge> : null}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {scriptName.get(row.illness_script_id) ?? "—"}
                      </TableCell>
                      <TableCell>{latest ? DIFFICULTY_LABEL[latest.difficulty] : "—"}</TableCell>
                      <TableCell>{latest ? CASE_TYPE_LABEL[latest.case_type] : "—"}</TableCell>
                      <TableCell><StatusBadge status={row.status} /></TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/profesor/casos/${row.id}`}>Ver</Link>
                          </Button>
                          <form action={duplicateCase.bind(null, row.id)}>
                            <SubmitButton variant="ghost" size="sm">
                              <Copy aria-hidden="true" />
                              Duplicar
                            </SubmitButton>
                          </form>
                        </div>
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
