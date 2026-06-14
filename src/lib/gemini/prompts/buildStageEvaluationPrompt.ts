import "server-only";

export interface StagePromptInput {
  formationLevel: "semiologia" | "medicina_interna";
  // Illness script del profesor (contexto experto, nunca visible al estudiante).
  illnessScript: Record<string, string | null>;
  // Solo información revelada HASTA esta etapa.
  revealedCaseInfo: string;
  stageTitle: string;
  stageInstruction: string;
  expectedAnswer: string | null;
  evaluationCriteria: string | null;
  // Dimensiones a evaluar en esta etapa.
  dimensions: Array<{ id: string; name: string; description: string | null }>;
  levelDescriptors: Record<string, string>;
  studentResponse: string;
  // Respuestas previas del estudiante (para valorar coherencia).
  previousResponses: Array<{ stage: string; answer: string }>;
}

/**
 * Construye el prompt de evaluación de una etapa. El prompt NO se persiste:
 * solo se guarda su versión (PROMPT_VERSION). Incluye la regla crítica de no
 * exigir datos que aún no han sido revelados al estudiante (sección 14).
 */
export function buildStageEvaluationPrompt(input: StagePromptInput): string {
  const dims = input.dimensions
    .map((d) => `  - ${d.name} (id: ${d.id})${d.description ? `: ${d.description}` : ""}`)
    .join("\n");

  const previous =
    input.previousResponses.length > 0
      ? input.previousResponses
          .map((p) => `  · ${p.stage}: ${p.answer}`)
          .join("\n")
      : "  (ninguna)";

  const scriptSections = Object.entries(input.illnessScript)
    .filter(([, v]) => v && String(v).trim())
    .map(([k, v]) => `  · ${k}: ${v}`)
    .join("\n");

  return `Eres un evaluador clínico experto en razonamiento clínico basado en illness scripts. Evalúas de forma FORMATIVA pero clínicamente RIGUROSA la respuesta de un estudiante a UNA etapa de un caso, en el nivel de formación: ${input.formationLevel === "semiologia" ? "Semiología" : "Medicina interna"}.

REGLAS CRÍTICAS QUE DEBES CUMPLIR:
1. Evalúa SOLO con base en la información revelada al estudiante hasta esta etapa. NO penalices ni exijas datos que aún NO se han revelado.
2. ${input.formationLevel === "semiologia" ? "En semiología NO evalúes plan terapéutico, conducta farmacológica ni priorización de manejo." : "Considera seguridad del paciente y priorización clínica cuando aplique."}
3. Si la respuesta es incompleta: califica bajo, explica qué faltó y da una recomendación concreta.
4. Si la respuesta es clínicamente PELIGROSA: añade una bandera en "safety_flags" explicando el riesgo.
5. Usa la escala de 4 niveles. Niveles:
${Object.entries(input.levelDescriptors).map(([k, v]) => `   - ${k}: ${v}`).join("\n")}

ILLNESS SCRIPT DE REFERENCIA (conocimiento experto, el estudiante NO lo ve):
${scriptSections || "  (sin contenido)"}

INFORMACIÓN DEL CASO REVELADA HASTA ESTA ETAPA:
${input.revealedCaseInfo || "  (presentación inicial del caso)"}

ETAPA ACTUAL: ${input.stageTitle}
INSTRUCCIÓN DADA AL ESTUDIANTE: ${input.stageInstruction}
RESPUESTA ESPERADA (referencia del profesor): ${input.expectedAnswer || "(no especificada)"}
CRITERIOS ESPECÍFICOS DEL PROFESOR: ${input.evaluationCriteria || "(ninguno)"}

DIMENSIONES A EVALUAR EN ESTA ETAPA:
${dims || "  (ninguna específica; evalúa la calidad global del razonamiento)"}

RESPUESTAS PREVIAS DEL ESTUDIANTE (para valorar coherencia):
${previous}

RESPUESTA DEL ESTUDIANTE A EVALUAR:
"""
${input.studentResponse}
"""

Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto adicional, sin Markdown) con esta forma exacta:
{
  "stage_id": "",
  "score": <entero 1-4: nivel global de la etapa>,
  "level": "insuficiente|basico|adecuado|excelente",
  "dimension_scores": [
    {"dimension_id": "<id exacto de la dimensión>", "dimension_name": "", "score": <1-4>, "level": "", "justification": "", "recommendation": ""}
  ],
  "strengths": ["..."],
  "improvement_areas": ["..."],
  "missed_clinical_data": ["datos YA revelados que el estudiante omitió; nunca datos no revelados"],
  "guiding_question": "pregunta orientadora para corregir el razonamiento",
  "formative_feedback": "retroalimentación breve y constructiva en español",
  "safety_flags": [],
  "confidence": "baja|media|alta"
}`;
}
