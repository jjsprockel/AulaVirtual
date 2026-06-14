import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type AuditAction =
  | "inicio_sesion"
  | "usuario_creado"
  | "usuario_editado"
  | "illness_script_creado"
  | "illness_script_editado"
  | "illness_script_publicado"
  | "caso_creado"
  | "caso_editado"
  | "caso_publicado"
  | "actividad_creada"
  | "actividad_asignada"
  | "actividad_cerrada"
  | "respuesta_enviada"
  | "evaluacion_ia"
  | "error_evaluacion_ia"
  | "exportacion"
  | "pdf_generado"
  | "configuracion_cambiada";

interface AuditEntry {
  actorId: string | null;
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  details?: Record<string, unknown>;
}

/** Registra un evento de auditoría. Nunca interrumpe el flujo principal. */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: entry.actorId,
      action: entry.action,
      entity_type: entry.entityType ?? null,
      entity_id: entry.entityId ?? null,
      details: entry.details ?? null,
    });
  } catch (error) {
    console.error("[audit] no se pudo registrar el evento:", error);
  }
}
