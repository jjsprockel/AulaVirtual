import { z } from "zod";

const req = (msg: string) => z.string().trim().min(3, msg);

// ----------------------------------------------------------------
// Illness scripts: borrador (todo opcional) y publicación (todo obligatorio)
// ----------------------------------------------------------------

export const scriptFieldKeys = [
  "name",
  "formation_level",
  "teaching_objective",
  "clinical_context",
  "predisposing_factors",
  "pathophysiology",
  "frequent_manifestations",
  "key_semiologic_findings",
  "discriminating_findings",
  "probability_reducing_findings",
  "priority_differentials",
  "model_problem_representation",
  "frequent_cognitive_errors",
  "guiding_questions",
] as const;

export const scriptDraftSchema = z.object({
  name: z.string().trim().optional().or(z.literal("")),
  formation_level: z.enum(["semiologia", "medicina_interna"]),
  teaching_objective: z.string().trim().optional().or(z.literal("")),
  clinical_context: z.string().trim().optional().or(z.literal("")),
  predisposing_factors: z.string().trim().optional().or(z.literal("")),
  pathophysiology: z.string().trim().optional().or(z.literal("")),
  frequent_manifestations: z.string().trim().optional().or(z.literal("")),
  key_semiologic_findings: z.string().trim().optional().or(z.literal("")),
  discriminating_findings: z.string().trim().optional().or(z.literal("")),
  probability_reducing_findings: z.string().trim().optional().or(z.literal("")),
  priority_differentials: z.string().trim().optional().or(z.literal("")),
  model_problem_representation: z.string().trim().optional().or(z.literal("")),
  frequent_cognitive_errors: z.string().trim().optional().or(z.literal("")),
  guiding_questions: z.string().trim().optional().or(z.literal("")),
});
export type ScriptDraftInput = z.infer<typeof scriptDraftSchema>;

export const scriptPublishSchema = z.object({
  name: req("El nombre del illness script es obligatorio."),
  formation_level: z.enum(["semiologia", "medicina_interna"]),
  teaching_objective: req("El objetivo docente es obligatorio."),
  clinical_context: req("El contexto clínico típico es obligatorio."),
  predisposing_factors: req("Los factores predisponentes son obligatorios."),
  pathophysiology: req("La fisiopatología esencial es obligatoria."),
  frequent_manifestations: req("Las manifestaciones frecuentes son obligatorias."),
  key_semiologic_findings: req("Los hallazgos semiológicos clave son obligatorios."),
  discriminating_findings: req("Los hallazgos discriminantes son obligatorios."),
  probability_reducing_findings: req(
    "Los hallazgos que disminuyen la probabilidad son obligatorios.",
  ),
  priority_differentials: req("Los diagnósticos diferenciales son obligatorios."),
  model_problem_representation: req(
    "La representación del problema modelo es obligatoria.",
  ),
  frequent_cognitive_errors: req("Los errores cognitivos frecuentes son obligatorios."),
  guiding_questions: req("Las preguntas orientadoras son obligatorias."),
});

// ----------------------------------------------------------------
// Casos clínicos
// ----------------------------------------------------------------

const pairList = z
  .array(z.object({ a: z.string().trim(), b: z.string().trim() }))
  .default([]);

export const caseDraftSchema = z.object({
  title: z.string().trim().optional().or(z.literal("")),
  difficulty: z.enum(["basico", "intermedio", "avanzado"]),
  case_type: z.enum([
    "prototipico",
    "atipico",
    "con_distractores",
    "comparativo",
    "trampa_cognitiva",
  ]),
  chief_complaint: z.string().trim().optional().or(z.literal("")),
  present_illness: z.string().trim().optional().or(z.literal("")),
  relevant_history: z.string().trim().optional().or(z.literal("")),
  medications: z.string().trim().optional().or(z.literal("")),
  vs_fc: z.string().trim().optional().or(z.literal("")),
  vs_fr: z.string().trim().optional().or(z.literal("")),
  vs_ta: z.string().trim().optional().or(z.literal("")),
  vs_temp: z.string().trim().optional().or(z.literal("")),
  vs_sato2: z.string().trim().optional().or(z.literal("")),
  initial_physical_exam: z.string().trim().optional().or(z.literal("")),
  progressive_information: pairList, // a = título, b = contenido
  available_paraclinics: pairList, // a = nombre, b = resultado
  expected_main_diagnosis: z.string().trim().optional().or(z.literal("")),
  expected_differentials: z.string().trim().optional().or(z.literal("")),
  expected_discriminating_findings: z.string().trim().optional().or(z.literal("")),
  expected_cognitive_biases: z.string().trim().optional().or(z.literal("")),
  teacher_model_feedback: z.string().trim().optional().or(z.literal("")),
});
export type CaseDraftInput = z.infer<typeof caseDraftSchema>;

export const casePublishSchema = caseDraftSchema.extend({
  title: req("El título del caso es obligatorio."),
  chief_complaint: req("El motivo de consulta es obligatorio."),
  present_illness: req("La enfermedad actual es obligatoria."),
  relevant_history: req("Los antecedentes relevantes son obligatorios."),
  medications: z.string().trim().min(1, "Indica los medicamentos (o escribe «Ninguno»)."),
  initial_physical_exam: req("El examen físico inicial es obligatorio."),
  expected_main_diagnosis: req("El diagnóstico principal esperado es obligatorio."),
  expected_differentials: req("Los diagnósticos diferenciales esperados son obligatorios."),
  expected_discriminating_findings: req(
    "Los hallazgos discriminantes esperados son obligatorios.",
  ),
  expected_cognitive_biases: req("Los sesgos cognitivos esperados son obligatorios."),
  teacher_model_feedback: req("La retroalimentación modelo es obligatoria."),
});

// ----------------------------------------------------------------
// Etapas
// ----------------------------------------------------------------

export const stageSaveSchema = z.object({
  stage_id: z.string().uuid(),
  instruction: z.string().trim().min(5, "La instrucción de la etapa es obligatoria."),
  revealed_information: z.string().trim().optional().or(z.literal("")),
  expected_answer: z.string().trim().optional().or(z.literal("")),
  evaluation_criteria: z.string().trim().optional().or(z.literal("")),
  model_feedback: z.string().trim().optional().or(z.literal("")),
  weight: z.coerce.number().min(0).max(10),
  dimension_ids: z.array(z.string().uuid()).default([]),
});
export type StageSaveInput = z.infer<typeof stageSaveSchema>;

// ----------------------------------------------------------------
// Actividades
// ----------------------------------------------------------------

export const activitySchema = z
  .object({
    name: z.string().trim().min(3, "Escribe el nombre de la actividad."),
    description: z.string().trim().optional().or(z.literal("")),
    course_id: z.string().uuid({ message: "Selecciona un curso." }),
    group_ids: z.array(z.string().uuid()).min(1, "Selecciona al menos un grupo."),
    case_version_ids: z
      .array(z.string().uuid())
      .min(1, "Selecciona al menos un caso."),
    opens_at: z.string().trim().optional().or(z.literal("")),
    closes_at: z.string().trim().optional().or(z.literal("")),
    time_limit_minutes: z.coerce.number().int().min(0).max(600).optional(),
    allow_late_submissions: z.boolean().default(false),
    results_visibility: z.enum(["inmediata", "al_cierre"]),
  })
  .refine(
    (v) =>
      !v.opens_at ||
      !v.closes_at ||
      new Date(v.closes_at).getTime() > new Date(v.opens_at).getTime(),
    { message: "La fecha de cierre debe ser posterior a la de apertura.", path: ["closes_at"] },
  );
export type ActivityInput = z.infer<typeof activitySchema>;

export const weightsSchema = z.object({
  activity_id: z.string().uuid(),
  weights: z.array(
    z.object({
      dimension_id: z.string().uuid(),
      weight: z.coerce.number().min(0).max(10),
    }),
  ),
});
export type WeightsInput = z.infer<typeof weightsSchema>;
