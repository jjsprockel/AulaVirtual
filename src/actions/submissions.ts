"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { runStageEvaluation } from "@/lib/evaluation/run-stage-evaluation";
import type { ActionResult } from "@/actions/auth";

/* ------------------------------------------------------------------
   Reglas críticas implementadas aquí (sección 29):
   1. Un solo intento por estudiante y caso (unique en submissions).
   2. Borradores conservados (draft_text, autosave).
   3. La respuesta enviada queda bloqueada (estado lo cambia solo el servidor).
   4. La etapa siguiente se habilita solo cuando la actual está evaluada
      (current_stage_order lo avanza solo el servidor).
   5. Si falla la IA → pendiente_evaluacion sin perder la respuesta.
   ------------------------------------------------------------------ */

interface ActivityRules {
  status: string;
  time_limit_minutes: number | null;
  closes_at: string | null;
  allow_late_submissions: boolean;
}

interface SubmissionContext {
  id: string;
  status: string;
  current_stage_order: number;
  started_at: string | null;
  case_version_id: string;
  activity_id: string;
  activity: ActivityRules;
}

/** Carga la entrega del estudiante con las reglas de su actividad (vía RLS). */
async function loadSubmission(submissionId: string): Promise<SubmissionContext | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("submissions")
    .select(
      `id, status, current_stage_order, started_at,
       activity_case:activity_cases(
         case_version_id,
         activity:activities(id, status, time_limit_minutes, closes_at, allow_late_submissions)
       )`,
    )
    .eq("id", submissionId)
    .maybeSingle();

  if (!data) return null;
  const ac = data.activity_case as unknown as {
    case_version_id: string;
    activity: (ActivityRules & { id: string }) | null;
  } | null;
  if (!ac?.activity) return null;

  return {
    id: data.id as string,
    status: data.status as string,
    current_stage_order: data.current_stage_order as number,
    started_at: data.started_at as string | null,
    case_version_id: ac.case_version_id,
    activity_id: ac.activity.id,
    activity: ac.activity,
  };
}

/** Fecha límite efectiva: tiempo por caso y/o cierre de la actividad. */
export async function computeDeadline(ctx: SubmissionContext): Promise<Date | null> {
  const candidates: number[] = [];
  if (ctx.activity.time_limit_minutes && ctx.started_at) {
    candidates.push(
      new Date(ctx.started_at).getTime() + ctx.activity.time_limit_minutes * 60_000,
    );
  }
  if (ctx.activity.closes_at && !ctx.activity.allow_late_submissions) {
    candidates.push(new Date(ctx.activity.closes_at).getTime());
  }
  return candidates.length > 0 ? new Date(Math.min(...candidates)) : null;
}

function canStillWork(ctx: SubmissionContext): boolean {
  if (ctx.activity.status === "abierta") return true;
  // Entregas tardías: el intento ya iniciado puede continuar tras el cierre.
  return ctx.activity.status === "cerrada" && ctx.activity.allow_late_submissions;
}

/** Inicia (o retoma) el intento único de un caso y abre la pantalla de resolución. */
export async function startCase(activityCaseId: string): Promise<void> {
  const session = await requireRole("estudiante");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("submissions")
    .select("id, status")
    .eq("activity_case_id", activityCaseId)
    .eq("student_id", session.userId)
    .maybeSingle<{ id: string; status: string }>();

  if (existing) {
    if (existing.status === "no_iniciada") {
      const admin = createAdminClient();
      await admin
        .from("submissions")
        .update({ status: "en_progreso", started_at: new Date().toISOString() })
        .eq("id", existing.id);
    }
    redirect(`/estudiante/resolver/${existing.id}`);
  }

  // La política RLS de INSERT valida: actividad abierta y asignada a su grupo.
  const { data: created, error } = await supabase
    .from("submissions")
    .insert({
      activity_case_id: activityCaseId,
      student_id: session.userId,
      status: "en_progreso",
      started_at: new Date().toISOString(),
      current_stage_order: 1,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !created) {
    redirect("/estudiante/actividades?error=iniciar");
  }

  redirect(`/estudiante/resolver/${created.id}`);
}

// ------------------------------------------------------------------
// Borradores (c25)
// ------------------------------------------------------------------

const draftSchema = z.object({
  submission_id: z.string().uuid(),
  case_stage_id: z.string().uuid(),
  draft_text: z.string().max(20000),
});

/** Autosave del borrador. RLS garantiza: etapa desbloqueada y estado borrador. */
export async function saveDraft(input: unknown): Promise<ActionResult> {
  await requireRole("estudiante");

  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { error: "Borrador inválido." };
  const { submission_id, case_stage_id, draft_text } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("stage_responses").upsert(
    { submission_id, case_stage_id, draft_text, status: "borrador" },
    { onConflict: "submission_id,case_stage_id" },
  );

  if (error) {
    // Respuesta ya enviada (bloqueada) u otra restricción de RLS.
    return { error: "No se pudo guardar el borrador." };
  }
  return { success: "Borrador guardado." };
}

// ------------------------------------------------------------------
// Envío de etapa con bloqueo (c26)
// ------------------------------------------------------------------

const submitSchema = z.object({
  submission_id: z.string().uuid(),
  case_stage_id: z.string().uuid(),
  text: z.string().max(20000),
  auto: z.boolean().default(false),
});

export async function submitStage(input: unknown): Promise<ActionResult> {
  const session = await requireRole("estudiante");

  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos." };
  const { submission_id, case_stage_id, text, auto } = parsed.data;

  const ctx = await loadSubmission(submission_id);
  if (!ctx) return { error: "No tienes acceso a esta entrega." };
  if (ctx.status !== "en_progreso") {
    return { error: "Este caso ya no está en progreso." };
  }
  if (!canStillWork(ctx)) {
    return { error: "La actividad está cerrada y no permite entregas tardías." };
  }

  // La etapa debe ser exactamente la actual y pedir respuesta.
  const supabase = await createClient();
  const { data: stage } = await supabase
    .from("case_stages")
    .select("id, stage_order, requires_response")
    .eq("id", case_stage_id)
    .maybeSingle<{ id: string; stage_order: number; requires_response: boolean }>();

  if (!stage || stage.stage_order !== ctx.current_stage_order || !stage.requires_response) {
    return { error: "Esta etapa no admite envío en este momento." };
  }

  // Tiempo: el autoenvío al expirar tiene un margen de gracia de 2 minutos.
  const deadline = await computeDeadline(ctx);
  if (deadline) {
    const grace = auto ? 120_000 : 0;
    if (Date.now() > deadline.getTime() + grace) {
      return { error: "El tiempo de este caso terminó." };
    }
  }

  const finalText = text.trim();
  if (!auto && finalText.length === 0) {
    return { error: "Escribe tu respuesta antes de enviar." };
  }

  // Bloqueo: una vez enviada, no se puede reenviar.
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("stage_responses")
    .select("id, status")
    .eq("submission_id", submission_id)
    .eq("case_stage_id", case_stage_id)
    .maybeSingle<{ id: string; status: string }>();

  if (existing && existing.status !== "borrador") {
    return { error: "Esta etapa ya fue enviada y quedó bloqueada." };
  }

  const payload = {
    submission_id,
    case_stage_id,
    response_text: finalText,
    draft_text: finalText,
    status: "en_evaluacion" as const,
    auto_submitted: auto,
    submitted_at: new Date().toISOString(),
  };

  const { data: saved, error } = existing
    ? await admin
        .from("stage_responses")
        .update(payload)
        .eq("id", existing.id)
        .select("id")
        .single<{ id: string }>()
    : await admin
        .from("stage_responses")
        .insert(payload)
        .select("id")
        .single<{ id: string }>();

  if (error || !saved) return { error: "No se pudo enviar la respuesta." };

  await logAudit({
    actorId: session.userId,
    action: "respuesta_enviada",
    entityType: "stage_responses",
    entityId: saved.id,
    details: { auto },
  });

  // Evaluación inmediata (Fase 7); si falla, queda pendiente sin perder nada.
  await runStageEvaluation(saved.id);

  revalidatePath(`/estudiante/resolver/${submission_id}`);
  return { success: auto ? "Tiempo agotado: tu respuesta se envió automáticamente." : "Respuesta enviada." };
}

// ------------------------------------------------------------------
// Etapas informativas (1 y 15): avanzar sin respuesta
// ------------------------------------------------------------------

export async function continueInfoStage(submissionId: string): Promise<void> {
  await requireRole("estudiante");

  const ctx = await loadSubmission(submissionId);
  if (!ctx || ctx.status !== "en_progreso" || !canStillWork(ctx)) {
    redirect(`/estudiante/resolver/${submissionId}`);
  }

  const supabase = await createClient();
  const { data: stage } = await supabase
    .from("case_stages")
    .select("requires_response, stage_order")
    .eq("case_version_id", ctx.case_version_id)
    .eq("stage_order", ctx.current_stage_order)
    .maybeSingle<{ requires_response: boolean; stage_order: number }>();

  // Solo se salta una etapa que no pide respuesta y que no sea la última.
  if (stage && !stage.requires_response && stage.stage_order < 15) {
    const admin = createAdminClient();
    await admin
      .from("submissions")
      .update({ current_stage_order: ctx.current_stage_order + 1 })
      .eq("id", submissionId);
  }

  revalidatePath(`/estudiante/resolver/${submissionId}`);
  redirect(`/estudiante/resolver/${submissionId}`);
}
