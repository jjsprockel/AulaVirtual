import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SummaryCard } from "@/components/shared/summary-card";

export const metadata: Metadata = { title: "Registros del LLM" };

interface LogRow {
  id: string;
  call_type: string;
  call_status: string;
  model_used: string;
  tokens_input: number | null;
  tokens_output: number | null;
  estimated_cost_usd: number | null;
  retry_number: number;
  created_at: string;
}

const STATUS_VARIANT: Record<string, "open" | "danger" | "warning"> = {
  exitosa: "open",
  error: "danger",
  bloqueada_por_limite: "warning",
};

export default async function LLMUsagePage() {
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("llm_usage_logs")
    .select("id, call_type, call_status, model_used, tokens_input, tokens_output, estimated_cost_usd, retry_number, created_at")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<LogRow[]>();

  const rows = logs ?? [];
  const total = rows.length;
  const errors = rows.filter((r) => r.call_status !== "exitosa").length;
  const cost = rows.reduce((acc, r) => acc + (r.estimated_cost_usd ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registros de uso del LLM"
        description="Últimas 100 llamadas. No se almacena el prompt: solo modelo, métricas, errores y reintentos."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Llamadas (recientes)" value={total} icon={FileText} />
        <SummaryCard title="Con error o bloqueo" value={errors} icon={FileText} />
        <SummaryCard title="Costo estimado" value={`$${cost.toFixed(4)}`} icon={FileText} />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="Sin registros todavía" text="Aparecerán al ejecutarse evaluaciones." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead className="text-right">Tokens (in/out)</TableHead>
                  <TableHead className="text-right">Costo</TableHead>
                  <TableHead className="text-right">Reintentos</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {format(new Date(row.created_at), "d MMM, HH:mm", { locale: es })}
                    </TableCell>
                    <TableCell>
                      {row.call_type === "evaluacion_etapa" ? "Etapa" : "Final"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <code className="text-xs">{row.model_used}</code>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.tokens_input ?? "—"} / {row.tokens_output ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.estimated_cost_usd != null ? `$${row.estimated_cost_usd.toFixed(5)}` : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.retry_number}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[row.call_status] ?? "secondary"}>
                        {row.call_status === "exitosa"
                          ? "Exitosa"
                          : row.call_status === "error"
                            ? "Error"
                            : "Bloqueada"}
                      </Badge>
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
