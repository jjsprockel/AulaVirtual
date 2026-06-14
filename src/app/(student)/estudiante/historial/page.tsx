import type { Metadata } from "next";
import { History } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

export const metadata: Metadata = { title: "Mi historial" };

interface Row {
  id: string;
  status: string;
  submitted_at: string | null;
  activity_case: {
    activity: { name: string } | null;
    version: { title: string } | null;
  } | null;
  final: Array<{ final_percentage: number; global_level: string }>;
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("submissions")
    .select(
      "id, status, submitted_at, activity_case:activity_cases(activity:activities(name), version:clinical_case_versions(title)), final:final_evaluations(final_percentage, global_level)",
    )
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  const completed = (rows ?? []).filter((r) => r.status === "evaluada" || r.final.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Mi historial" description="Tus casos resueltos y resultados." />
      {completed.length === 0 ? (
        <EmptyState
          icon={History}
          title="Aún no tienes casos completados"
          text="Cuando termines un caso, su resultado aparecerá aquí."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Caso</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Nivel</TableHead>
                  <TableHead className="text-right">Resultado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {completed.map((row) => {
                  const final = row.final?.[0];
                  return (
                    <TableRow key={row.id}>
                      <TableCell>{row.activity_case?.activity?.name ?? "—"}</TableCell>
                      <TableCell className="font-medium">
                        {row.activity_case?.version?.title ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {row.submitted_at
                          ? format(new Date(row.submitted_at), "d MMM yyyy", { locale: es })
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {final ? <StatusBadge status={final.global_level} /> : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {final ? (
                          <a
                            href={`/estudiante/resultado/${row.id}`}
                            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                          >
                            {Math.round(final.final_percentage)}%
                          </a>
                        ) : (
                          "—"
                        )}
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
