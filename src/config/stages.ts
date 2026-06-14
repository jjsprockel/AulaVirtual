import type { UserRole } from "@/types/domain";

/**
 * Las 15 etapas fijas del caso (sección 10 de la especificación).
 * En semiología, la etapa 12 se adapta a "siguiente paso semiológico o
 * diagnóstico inicial" y no a tratamiento.
 */

export type FormationLevel = "semiologia" | "medicina_interna";

export interface StageDef {
  key: string;
  order: number;
  title: string;
  /** Instrucción por defecto para el estudiante (editable por el profesor). */
  instruction: string;
  /** Variante de la instrucción para semiología (si aplica). */
  instructionSemiologia?: string;
  /** Las etapas 1 y 15 no piden respuesta del estudiante. */
  requiresResponse: boolean;
  defaultWeight: number;
  /** Códigos de dimensiones por defecto en cada rúbrica (editables). */
  dimensionCodes: Record<FormationLevel, string[]>;
}

export const STAGES: StageDef[] = [
  {
    key: "caso_inicial",
    order: 1,
    title: "Caso inicial",
    instruction:
      "Lee con atención la presentación inicial del caso. Cuando estés listo, continúa a la primera pregunta.",
    requiresResponse: false,
    defaultWeight: 0,
    dimensionCodes: { semiologia: [], medicina_interna: [] },
  },
  {
    key: "identificacion_problema",
    order: 2,
    title: "Identificación del problema principal",
    instruction:
      "¿Cuál es el problema clínico principal de este paciente? Justifica tu elección.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["identificacion_problema"],
      medicina_interna: ["identificacion_problema"],
    },
  },
  {
    key: "representacion_inicial",
    order: 3,
    title: "Representación inicial del problema",
    instruction:
      "Construye una representación inicial del problema en una o dos frases, usando calificadores semánticos (agudo/crónico, progresivo, etc.).",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["representacion_problema"],
      medicina_interna: ["representacion_problema"],
    },
  },
  {
    key: "hipotesis_iniciales",
    order: 4,
    title: "Hipótesis diagnósticas iniciales",
    instruction:
      "Enumera tus hipótesis diagnósticas iniciales (mínimo tres) ordenadas por plausibilidad.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["diferencial_inicial"],
      medicina_interna: ["hipotesis_diagnosticas"],
    },
  },
  {
    key: "datos_favor_contra",
    order: 5,
    title: "Datos a favor y en contra",
    instruction:
      "Para cada hipótesis, señala los datos del caso a favor y en contra.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["diferencial_inicial", "hallazgos_semiologicos"],
      medicina_interna: ["datos_favor_contra"],
    },
  },
  {
    key: "hallazgos_discriminantes",
    order: 6,
    title: "Hallazgos discriminantes",
    instruction:
      "¿Qué hallazgos de la historia o del examen físico son los más discriminantes entre tus hipótesis? Explica por qué.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["hallazgos_discriminantes"],
      medicina_interna: ["hallazgos_discriminantes"],
    },
  },
  {
    key: "informacion_adicional",
    order: 7,
    title: "Solicitud o interpretación de información adicional",
    instruction:
      "Indica qué información adicional solicitarías (interrogatorio, examen físico o paraclínicos disponibles) e interpreta los resultados que se te revelan.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["historia_dirigida", "examen_fisico_dirigido"],
      medicina_interna: ["uso_informacion_adicional", "pruebas_justificadas"],
    },
  },
  {
    key: "integracion_fisiopatologica",
    order: 8,
    title: "Integración fisiopatológica",
    instruction:
      "Integra los hallazgos en una explicación fisiopatológica coherente del cuadro.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["integracion_fisiopatologica"],
      medicina_interna: ["integracion_fisiopatologica"],
    },
  },
  {
    key: "diferencial_priorizado",
    order: 9,
    title: "Diagnóstico diferencial priorizado",
    instruction:
      "Presenta tu diagnóstico diferencial priorizado, justificando el orden por probabilidad y gravedad.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["diferencial_inicial"],
      medicina_interna: ["priorizacion_diagnostica"],
    },
  },
  {
    key: "diagnostico_mas_probable",
    order: 10,
    title: "Diagnóstico más probable",
    instruction:
      "¿Cuál es el diagnóstico más probable? Argumenta con los datos del caso.",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["diferencial_inicial", "hallazgos_discriminantes"],
      medicina_interna: ["priorizacion_diagnostica", "hallazgos_discriminantes"],
    },
  },
  {
    key: "diagnostico_peligroso",
    order: 11,
    title: "Diagnóstico peligroso que no debe omitirse",
    instruction:
      "¿Qué diagnóstico peligroso no debe omitirse en este paciente y cómo lo descartarías?",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["diferencial_inicial"],
      medicina_interna: ["diagnostico_peligroso", "seguridad_paciente"],
    },
  },
  {
    key: "plan_inicial",
    order: 12,
    title: "Plan diagnóstico o terapéutico inicial",
    instruction:
      "Propón el plan diagnóstico o terapéutico inicial, justificando cada decisión.",
    instructionSemiologia:
      "Indica el siguiente paso semiológico o el diagnóstico inicial que plantearías para confirmar tu hipótesis. (Nivel semiología: no se evalúa tratamiento.)",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["examen_fisico_dirigido", "historia_dirigida"],
      medicina_interna: ["plan_inicial_manejo", "priorizacion_clinica"],
    },
  },
  {
    key: "reflexion_metacognitiva",
    order: 13,
    title: "Reflexión metacognitiva sobre sesgos",
    instruction:
      "Reflexiona: ¿qué sesgos cognitivos pudieron influir en tu razonamiento durante este caso?",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["metacognicion"],
      medicina_interna: ["metacognicion"],
    },
  },
  {
    key: "pregunta_autoaprendizaje",
    order: 14,
    title: "Pregunta de autoaprendizaje",
    instruction:
      "Formula una pregunta de autoaprendizaje derivada de este caso (qué necesitas estudiar y por qué).",
    requiresResponse: true,
    defaultWeight: 1,
    dimensionCodes: {
      semiologia: ["metacognicion"],
      medicina_interna: ["metacognicion"],
    },
  },
  {
    key: "cierre",
    order: 15,
    title: "Cierre con retroalimentación automática",
    instruction: "Fin del caso. Revisa tu retroalimentación final consolidada.",
    requiresResponse: false,
    defaultWeight: 0,
    dimensionCodes: { semiologia: [], medicina_interna: [] },
  },
];

/** Instrucción aplicable según el nivel de formación. */
export function stageInstruction(stage: StageDef, level: FormationLevel): string {
  return level === "semiologia" && stage.instructionSemiologia
    ? stage.instructionSemiologia
    : stage.instruction;
}

export const CASE_TYPE_LABEL: Record<string, string> = {
  prototipico: "Prototípico",
  atipico: "Atípico",
  con_distractores: "Con distractores",
  comparativo: "Comparativo con diferencial",
  trampa_cognitiva: "Con trampa cognitiva",
};

export const DIFFICULTY_LABEL: Record<string, string> = {
  basico: "Básico",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

export const LEVEL_LABEL: Record<FormationLevel, string> = {
  semiologia: "Semiología",
  medicina_interna: "Medicina interna",
};

export const FICTIONAL_WARNING =
  "Los casos deben ser ficticios y no deben contener datos identificables de pacientes reales.";

export type { UserRole };
