import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Auditoría" };

const ACTION_LABEL: Record<string, string> = {
  inicio_sesion: "Inicio de sesión",
  usuario_creado: "Usuario creado",
  usuario_editado: "Usuario editado",
  illness_script_creado: "Illness script creado",
  illness_script_editado: "Illness script editado",
  illness_script_publicado: "Illness script publicado",
  caso_creado: "Caso creado",
  caso_editado: "Caso editado",
  caso_publicado: "Caso publicado",
  actividad_creada: "Actividad creada",
  actividad_asignada: "Actividad asignada",
  actividad_cerrada: "Actividad cerrada",
  respuesta_enviada: "Respuesta enviada",
  evaluacion_ia: "Evaluación de IA",
  error_evaluacion_ia: "Error de evaluación de IA",
  exportacion: "Exportación",
  pdf_generado: "PDF generado",
  configuracion_cambiada: "Configuración cambiada",
};

interface Row {
  id: string;
  action: string;
  entity_type: string | null;
  created_at: string;
  actor: { full_name: string } | null;
}

export default async function AuditPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("audit_logs")
    .select("id, action, entity_type, created_at, actor:profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditoría"
        description="Últimos 100 eventos registrados en la plataforma."
      />

      {!rows || rows.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="Sin eventos todavía"
          text="Los inicios de sesión y cambios de configuración aparecerán aquí."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Entidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {format(new Date(row.created_at), "d MMM yyyy, HH:mm", { locale: es })}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          row.action.startsWith("error") ? "danger" : "secondary"
                        }
                      >
                        {ACTION_LABEL[row.action] ?? row.action}
                      </Badge>
                    </TableCell>
                    <TableCell>{row.actor?.full_name ?? "Sistema"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.entity_type ?? "—"}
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
