import "server-only";

export interface FinalPromptInput {
  formationLevel: "semiologia" | "medicina_interna";
  caseTitle: string;
  illnessScript: Record<string, string | null>;
  expectedReasoning: {
    mainDiagnosis: string | null;
    differentials: string | null;
    discriminatingFindings: string | null;
    cognitiveBiases: string | null;
  };
  // Resumen ya calculado por el motor (puntajes ponderados por dimensión).
  computed: {
    finalScore: number;
    finalPercentage: number;
    globalLevel: string;
    dimensionSummary: Array<{
      dimension_id: string;
      dimension_name: string;
      weighted_score: number;
      level: string;
    }>;
  };
  // Trazabilidad por etapa: respuesta + retroalimentación recibida.
  stages: Array<{
    title: string;
    answer: string;
    feedback: string | null;
    level: string;
  }>;
}

/**
 * Construye el prompt de la evaluación consolidada. Los PUNTAJES ya vienen
 * calculados de forma determinista (computeWeightedFinal); aquí Gemini solo
 * redacta la síntesis cualitativa, respetando los números entregados.
 */
export function buildFinalEvaluationPrompt(input: FinalPromptInput): string {
  const dims = input.computed.dimensionSummary
    .map((d) => `  - ${d.dimension_name} (id: ${d.dimension_id}): ${d.weighted_score}/4 (${d.level})`)
    .join("\n");

  const stages = input.stages
    .map(
      (s) =>
        `  · ${s.title} [${s.level}]\n    Respuesta: ${s.answer}\n    Retroalimentación: ${s.feedback ?? "(sin evaluar)"}`,
    )
    .join("\n");

  const scriptSections = Object.entries(input.illnessScript)
    .filter(([, v]) => v && String(v).trim())
    .map(([k, v]) => `  · ${k}: ${v}`)
    .join("\n");

  return `Eres un evaluador clínico experto. Redacta la EVALUACIÓN CONSOLIDADA de un estudiante que resolvió un caso completo de razonamiento clínico (nivel: ${input.formationLevel === "semiologia" ? "Semiología" : "Medicina interna"}).

IMPORTANTE: los puntajes ya están calculados de forma determinista. NO los recalcules ni los cambies; respétalos y úsalos para tu síntesis cualitativa. Devuelve los mismos números.

PUNTAJES YA CALCULADOS:
- Puntaje final (escala 0-4): ${input.computed.finalScore}
- Porcentaje final: ${input.computed.finalPercentage}
- Nivel global: ${input.computed.globalLevel}
- Por dimensión:
${dims || "  (sin dimensiones)"}

ILLNESS SCRIPT DE REFERENCIA:
${scriptSections || "  (sin contenido)"}

RAZONAMIENTO ESPERADO:
  · Diagnóstico principal: ${input.expectedReasoning.mainDiagnosis ?? "—"}
  · Diferenciales: ${input.expectedReasoning.differentials ?? "—"}
  · Hallazgos discriminantes: ${input.expectedReasoning.discriminatingFindings ?? "—"}
  · Sesgos cognitivos esperados: ${input.expectedReasoning.cognitiveBiases ?? "—"}

DESEMPEÑO POR ETAPA:
${stages || "  (sin etapas)"}

Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto adicional, sin Markdown) con esta forma exacta:
{
  "submission_id": "",
  "final_score": ${input.computed.finalScore},
  "final_percentage": ${input.computed.finalPercentage},
  "global_level": "${input.computed.globalLevel}",
  "dimension_summary": [
    {"dimension_id": "", "dimension_name": "", "weighted_score": <número>, "level": "", "summary_feedback": "síntesis cualitativa de la dimensión"}
  ],
  "main_strengths": ["..."],
  "priority_improvement_areas": ["..."],
  "study_recommendations": ["recomendaciones concretas de estudio"],
  "comparison_with_expected_reasoning": "compara el razonamiento del estudiante con el esperado",
  "probable_cognitive_biases": ["sesgos probables observados"],
  "teacher_recommendation": "recomendación dirigida al profesor",
  "student_feedback": "mensaje formativo y motivador para el estudiante, en español",
  "pdf_summary_text": "resumen de 3-4 frases para el informe PDF"
}

Para "dimension_summary" usa exactamente las dimensiones y puntajes ya calculados.`;
}
