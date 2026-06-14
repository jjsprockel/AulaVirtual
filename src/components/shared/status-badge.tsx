import { Badge } from "@/components/ui/badge";

const MAP: Record<string, { label: string; variant:
  "draft" | "open" | "scheduled" | "closed" | "secondary" | "warning" | "danger" }> = {
  borrador: { label: "Borrador", variant: "draft" },
  publicado: { label: "Publicado", variant: "open" },
  archivado: { label: "Archivado", variant: "secondary" },
  programada: { label: "Programada", variant: "scheduled" },
  abierta: { label: "Abierta", variant: "open" },
  cerrada: { label: "Cerrada", variant: "closed" },
  archivada: { label: "Archivada", variant: "secondary" },
  no_iniciada: { label: "No iniciada", variant: "draft" },
  en_progreso: { label: "En progreso", variant: "scheduled" },
  enviada: { label: "Enviada", variant: "warning" },
  evaluada: { label: "Evaluada", variant: "open" },
  pendiente_evaluacion: { label: "Pendiente de evaluación", variant: "warning" },
};

export function StatusBadge({ status }: { status: string }) {
  const item = MAP[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
