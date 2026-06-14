"use server";

import { revalidatePath } from "next/cache";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { evaluateStage } from "@/lib/gemini/evaluateStage";
import { generateFinalEvaluation } from "@/lib/gemini/generateFinalEvaluation";
import type { ActionResult } from "@/actions/auth";

/**
 * c31 — Reintenta una evaluación de etapa que quedó pendiente.
 * Permitido a profesor del curso o administrador. Vuelve a poner la respuesta
 * 'en_evaluacion' y ejecuta evaluateStage; si tiene éxito, avanza la etapa y,
 * de corresponder, genera la evaluación final.
 */
export async function retryStageEvaluation(
  stageResponseId: string,
): Promise<ActionResult> {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo") {
    return { error: "Sesión no válida." };
  }
  if (session.profile.role === "estudiante") {
    return { error: "No tienes permiso para reintentar evaluaciones." };
  }

  // Verificar que la respuesta esté en estado pendiente y sea accesible.
  const supabase = await createClient();
  const { data: response } = await supabase
    .from("stage_responses")
    .select("id, status, submission_id")
    .eq("id", stageResponseId)
    .maybeSingle<{ id: string; status: string; submission_id: string }>();

  if (!response) return { error: "Respuesta no encontrada o sin acceso." };
  if (response.status !== "pendiente_evaluacion") {
    return { error: "Esta respuesta no está pendiente de evaluación." };
  }

  const result = await evaluateStage(stageResponseId);

  if (!result.ok) {
    if (result.blocked) return { error: result.reason ?? "Límite de consumo alcanzado." };
    return { error: "La evaluación volvió a fallar. Intenta más tarde." };
  }

  revalidatePath(`/profesor/actividades`);
  return { success: "Evaluación completada." };
}

/** Reintenta la generación de la evaluación final de una entrega. */
export async function retryFinalEvaluation(
  submissionId: string,
): Promise<ActionResult> {
  const session = await getSessionProfile();
  if (!session || session.profile.role === "estudiante") {
    return { error: "No tienes permiso para esta acción." };
  }

  const result = await generateFinalEvaluation(submissionId);
  if (!result.ok) return { error: result.reason ?? "No se pudo generar la evaluación." };

  revalidatePath(`/profesor/actividades`);
  return { success: "Evaluación final generada." };
}
