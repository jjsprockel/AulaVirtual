import type { EvaluationLevel } from "@/types/evaluation";

/** Convierte un puntaje 1–4 al nivel correspondiente. */
export function scoreToLevel(score: number): EvaluationLevel {
  if (score >= 3.5) return "excelente";
  if (score >= 2.5) return "adecuado";
  if (score >= 1.5) return "basico";
  return "insuficiente";
}

export interface DimensionAggregate {
  dimension_id: string;
  dimension_name: string;
  weight: number;
  scores: number[]; // puntajes 1–4 obtenidos en las etapas que la evaluaron
}

export interface WeightedResult {
  finalScore: number; // 0–4 ponderado
  finalPercentage: number; // 0–100
  globalLevel: EvaluationLevel;
  dimensionSummary: Array<{
    dimension_id: string;
    dimension_name: string;
    weighted_score: number; // promedio 1–4 de la dimensión
    level: EvaluationLevel;
  }>;
}

/**
 * Puntaje final = promedio de las dimensiones (promedio de sus puntajes de
 * etapa) ponderado por el peso configurado por el profesor en la actividad.
 * El porcentaje normaliza la escala 1–4 a 0–100.
 */
export function computeWeightedFinal(
  dimensions: DimensionAggregate[],
): WeightedResult {
  const active = dimensions.filter((d) => d.scores.length > 0 && d.weight > 0);

  const summary = active.map((d) => {
    const avg = d.scores.reduce((a, b) => a + b, 0) / d.scores.length;
    return {
      dimension_id: d.dimension_id,
      dimension_name: d.dimension_name,
      weighted_score: Number(avg.toFixed(2)),
      level: scoreToLevel(avg),
    };
  });

  const totalWeight = active.reduce((a, d) => a + d.weight, 0);
  const finalScore =
    totalWeight > 0
      ? active.reduce((acc, d, i) => acc + summary[i]!.weighted_score * d.weight, 0) /
        totalWeight
      : 0;

  // Escala 1–4 → 0–100: (score - 1) / 3.
  const finalPercentage = Number((((finalScore - 1) / 3) * 100).toFixed(2));

  return {
    finalScore: Number(finalScore.toFixed(2)),
    finalPercentage: Math.max(0, finalPercentage),
    globalLevel: scoreToLevel(finalScore),
    dimensionSummary: summary,
  };
}
