import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

interface UsageLog {
  callType: "evaluacion_etapa" | "evaluacion_final";
  callStatus: "exitosa" | "error" | "bloqueada_por_limite";
  model: string;
  promptVersion?: string;
  userId?: string | null;
  courseId?: string | null;
  activityId?: string | null;
  clinicalCaseId?: string | null;
  submissionId?: string | null;
  stageResponseId?: string | null;
  charsSent?: number | null;
  charsReceived?: number | null;
  tokensInput?: number | null;
  tokensOutput?: number | null;
  estimatedCostUsd?: number | null;
  retryNumber?: number;
  errorMessage?: string | null;
}

/**
 * Registra una llamada al LLM. NUNCA guarda el prompt completo: solo la
 * versión (promptVersion) y las métricas de consumo (sección 27/28).
 */
export async function logLLMUsage(log: UsageLog): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("llm_usage_logs").insert({
      call_type: log.callType,
      call_status: log.callStatus,
      model_used: log.model,
      prompt_version: log.promptVersion ?? null,
      user_id: log.userId ?? null,
      course_id: log.courseId ?? null,
      activity_id: log.activityId ?? null,
      clinical_case_id: log.clinicalCaseId ?? null,
      submission_id: log.submissionId ?? null,
      stage_response_id: log.stageResponseId ?? null,
      chars_sent: log.charsSent ?? null,
      chars_received: log.charsReceived ?? null,
      tokens_input: log.tokensInput ?? null,
      tokens_output: log.tokensOutput ?? null,
      estimated_cost_usd: log.estimatedCostUsd ?? null,
      retry_number: log.retryNumber ?? 0,
      error_message: log.errorMessage ?? null,
    });
  } catch (error) {
    console.error("[llm] no se pudo registrar el uso:", error);
  }
}

/** Costo estimado (USD) para los modelos flash; null si no se conoce el modelo. */
export function estimateCost(
  model: string,
  tokensInput: number | null,
  tokensOutput: number | null,
): number | null {
  if (tokensInput === null && tokensOutput === null) return null;
  // Tarifas aproximadas por millón de tokens (orientativas).
  const rates: Record<string, { in: number; out: number }> = {
    "gemini-2.0-flash": { in: 0.1, out: 0.4 },
    "gemini-1.5-flash": { in: 0.075, out: 0.3 },
    "gemini-1.5-pro": { in: 1.25, out: 5 },
  };
  const rate = rates[model];
  if (!rate) return null;
  const cost =
    ((tokensInput ?? 0) / 1_000_000) * rate.in +
    ((tokensOutput ?? 0) / 1_000_000) * rate.out;
  return Number(cost.toFixed(6));
}
