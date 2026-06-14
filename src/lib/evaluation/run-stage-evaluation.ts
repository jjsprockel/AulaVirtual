import "server-only";
import { evaluateStage } from "@/lib/gemini/evaluateStage";

/**
 * Punto de entrada de la evaluación automática de una etapa, invocado al
 * enviar (submitStage). Delega en el servicio Gemini de extremo a extremo.
 * Si la evaluación no puede completarse, evaluateStage deja la respuesta como
 * 'pendiente_evaluacion' sin perder el texto del estudiante (regla 29.5).
 */
export async function runStageEvaluation(
  stageResponseId: string,
): Promise<{ ok: boolean }> {
  const result = await evaluateStage(stageResponseId);
  return { ok: result.ok };
}
