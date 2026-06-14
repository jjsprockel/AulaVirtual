import { z } from "zod";

const levelEnum = z.enum(["insuficiente", "basico", "adecuado", "excelente"]);
const confidenceEnum = z.enum(["baja", "media", "alta"]);

const dimensionScoreSchema = z.object({
  dimension_id: z.string(),
  dimension_name: z.string(),
  score: z.coerce.number().min(1).max(4),
  level: levelEnum,
  justification: z.string(),
  recommendation: z.string(),
});

/** Salida obligatoria por etapa (sección 15). */
export const stageEvaluationSchema = z.object({
  stage_id: z.string().optional().default(""),
  score: z.coerce.number().min(1).max(4),
  level: levelEnum,
  dimension_scores: z.array(dimensionScoreSchema).default([]),
  strengths: z.array(z.string()).default([]),
  improvement_areas: z.array(z.string()).default([]),
  missed_clinical_data: z.array(z.string()).default([]),
  guiding_question: z.string().default(""),
  formative_feedback: z.string().default(""),
  safety_flags: z.array(z.string()).default([]),
  confidence: confidenceEnum.default("media"),
});
export type StageEvaluationJson = z.infer<typeof stageEvaluationSchema>;

/** Salida obligatoria final (sección 16). */
export const finalEvaluationSchema = z.object({
  submission_id: z.string().optional().default(""),
  final_score: z.coerce.number().min(0),
  final_percentage: z.coerce.number().min(0).max(100),
  global_level: levelEnum,
  dimension_summary: z
    .array(
      z.object({
        dimension_id: z.string(),
        dimension_name: z.string(),
        weighted_score: z.coerce.number(),
        level: levelEnum,
        summary_feedback: z.string(),
      }),
    )
    .default([]),
  main_strengths: z.array(z.string()).default([]),
  priority_improvement_areas: z.array(z.string()).default([]),
  study_recommendations: z.array(z.string()).default([]),
  comparison_with_expected_reasoning: z.string().default(""),
  probable_cognitive_biases: z.array(z.string()).default([]),
  teacher_recommendation: z.string().default(""),
  student_feedback: z.string().default(""),
  pdf_summary_text: z.string().default(""),
});
export type FinalEvaluationJson = z.infer<typeof finalEvaluationSchema>;

/**
 * Intenta reparar y parsear texto que debería ser JSON:
 *  - quita cercos ```json
 *  - recorta al primer { … último }
 */
export function repairAndParse(raw: string): unknown {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();

  try {
    return JSON.parse(text);
  } catch {
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(text.slice(first, last + 1));
    }
    throw new Error("No se pudo extraer un objeto JSON de la respuesta.");
  }
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function validateStageJson(raw: string): ValidationResult<StageEvaluationJson> {
  try {
    const parsed = stageEvaluationSchema.parse(repairAndParse(raw));
    return { ok: true, data: parsed };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "JSON inválido." };
  }
}

export function validateFinalJson(raw: string): ValidationResult<FinalEvaluationJson> {
  try {
    const parsed = finalEvaluationSchema.parse(repairAndParse(raw));
    return { ok: true, data: parsed };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "JSON inválido." };
  }
}
