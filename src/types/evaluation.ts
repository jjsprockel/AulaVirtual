/** Estructuras de la evaluación automática (secciones 15 y 16 de la especificación). */

export type EvaluationLevel = "insuficiente" | "basico" | "adecuado" | "excelente";

export interface DimensionScore {
  dimension_id: string;
  dimension_name: string;
  score: number;
  level: EvaluationLevel | string;
  justification: string;
  recommendation: string;
}

export interface StageEvaluationData {
  score: number;
  level: EvaluationLevel | string;
  dimension_scores: DimensionScore[];
  strengths: string[];
  improvement_areas: string[];
  missed_clinical_data: string[];
  guiding_question: string | null;
  formative_feedback: string | null;
  safety_flags: string[];
}

export interface FinalEvaluationData {
  final_score: number;
  final_percentage: number;
  global_level: EvaluationLevel | string;
  dimension_summary: Array<{
    dimension_id: string;
    dimension_name: string;
    weighted_score: number;
    level: string;
    summary_feedback: string;
  }>;
  main_strengths: string[];
  priority_improvement_areas: string[];
  study_recommendations: string[];
  comparison_with_expected_reasoning: string | null;
  probable_cognitive_biases: string[];
  student_feedback: string | null;
}

export const LEVEL_LABEL_ES: Record<string, string> = {
  insuficiente: "Insuficiente",
  basico: "Básico",
  adecuado: "Adecuado",
  excelente: "Excelente",
};

export const LEVEL_BADGE: Record<string, "danger" | "warning" | "open"> = {
  insuficiente: "danger",
  basico: "warning",
  adecuado: "open",
  excelente: "open",
};
