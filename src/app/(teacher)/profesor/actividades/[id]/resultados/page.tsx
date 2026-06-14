import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, BarChart3, CheckCircle2, FileDown, Users } from "lucide-react";
import { loadActivityResults } from "@/lib/results/aggregate";
import { LEVEL_LABEL_ES, LEVEL_BADGE } from "@/types/evaluation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { SummaryCard } from "@/components/shared/summary-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { DimensionRadar } from "@/components/results/dimension-radar";
import { ExportPanel } from "@/components/results/export-panel";

export const metadata: Metadata = { title: "Resultados de la actividad" };

export default async function ActivityResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const results = await loadActivityResults(id);
  if (!results) notFound();

  const radarData = results.dimensions.map((d) => ({
    dimension: d.dimensionName,
    promedio: d.average,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resultados"
        description={`${results.activity.name} · ${results.activity.courseName}`}
      >
        <Button asChild variant="outline">
          <Link href={`/profesor/actividades/${id}`}>Ver actividad</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Entregas" value={results.summary.totalAssigned} icon={Users} />
        <SummaryCard title="Evaluadas" value={results.summary.evaluated} icon={CheckCircle2} />
        <SummaryCard
          title="Promedio"
          value={results.summary.averagePercentage !== null ? `${results.summary.averagePercentage}%` : "—"}
          icon={BarChart3}
        />
        <SummaryCard
          title="Banderas de seguridad"
          value={results.summary.safetyFlags}
          icon={AlertTriangle}
        />
      </div>

      {/* Resultados por estudiante */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resultados por estudiante</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead>Caso</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Resultado</TableHead>
                <TableHead>Nivel</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Aún no hay entregas.
                  </TableCell>
                </TableRow>
              ) : (
                results.students.map((s) => (
                  <TableRow key={s.submissionId}>
                    <TableCell className="font-medium">
                      {s.studentName}
                      {s.hasSafetyFlag ? (
                        <AlertTriangle className="ml-1.5 inline size-3.5 text-status-danger" aria-label="Bandera de seguridad" />
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{s.caseTitle}</TableCell>
                    <TableCell><StatusBadge status={s.status} /></TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.finalPercentage !== null ? `${Math.round(s.finalPercentage)}%` : "—"}
                    </TableCell>
                    <TableCell>
                      {s.globalLevel ? (
                        <Badge variant={LEVEL_BADGE[s.globalLevel] ?? "secondary"}>
                          {LEVEL_LABEL_ES[s.globalLevel] ?? s.globalLevel}
                        </Badge>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/profesor/actividades/${id}/resultados/${s.submissionId}`}>
                          Revisar
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Resultados por dimensión */}
      {results.dimensions.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Desempeño por dimensión</CardTitle>
            </CardHeader>
            <CardContent>
              <DimensionRadar data={radarData} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Promedio por dimensión</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dimensión</TableHead>
                    <TableHead className="text-right">Promedio</TableHead>
                    <TableHead className="text-right">Evaluaciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.dimensions.map((d) => (
                    <TableRow key={d.dimensionId}>
                      <TableCell>{d.dimensionName}</TableCell>
                      <TableCell className="text-right tabular-nums">{d.average.toFixed(2)} / 4</TableCell>
                      <TableCell className="text-right tabular-nums">{d.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Exportaciones */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileDown className="size-4" aria-hidden="true" />
            Exportar resultados
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ExportPanel activityId={id} />
        </CardContent>
      </Card>
    </div>
  );
}
