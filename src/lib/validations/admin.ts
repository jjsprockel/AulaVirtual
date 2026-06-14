import { z } from "zod";

// ----------------------------------------------------------------
// Usuarios
// ----------------------------------------------------------------

export const userBaseSchema = z.object({
  full_name: z.string().min(3, "Escribe el nombre completo."),
  email: z
    .string()
    .min(1, "Escribe el correo.")
    .email("El correo no tiene un formato válido."),
  role: z.enum(["admin", "profesor", "estudiante"], {
    message: "Selecciona un rol.",
  }),
  institutional_code: z.string().trim().max(40).optional().or(z.literal("")),
  status: z.enum(["activo", "inactivo"]),
  course_ids: z.array(z.string().uuid()).default([]),
  group_ids: z.array(z.string().uuid()).default([]),
});

export const userCreateSchema = userBaseSchema.extend({
  password: z
    .string()
    .min(8, "La contraseña inicial debe tener al menos 8 caracteres."),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userUpdateSchema = userBaseSchema.extend({
  id: z.string().uuid(),
});
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

// ----------------------------------------------------------------
// Estructura académica
// ----------------------------------------------------------------

export const institutionSchema = z.object({
  name: z.string().min(3, "Escribe el nombre de la institución."),
  short_name: z.string().trim().max(30).optional().or(z.literal("")),
});
export type InstitutionInput = z.infer<typeof institutionSchema>;

export const programSchema = z.object({
  name: z.string().min(3, "Escribe el nombre del programa."),
  institution_id: z.string().uuid({ message: "Selecciona una institución." }),
});
export type ProgramInput = z.infer<typeof programSchema>;

export const courseSchema = z.object({
  name: z.string().min(3, "Escribe el nombre del curso."),
  program_id: z.string().uuid({ message: "Selecciona un programa." }),
  formation_level: z.enum(["semiologia", "medicina_interna"], {
    message: "Selecciona el nivel de formación.",
  }),
});
export type CourseInput = z.infer<typeof courseSchema>;

export const groupSchema = z.object({
  name: z.string().min(2, "Escribe el nombre del grupo."),
  course_id: z.string().uuid({ message: "Selecciona un curso." }),
});
export type GroupInput = z.infer<typeof groupSchema>;

// ----------------------------------------------------------------
// Asignaciones
// ----------------------------------------------------------------

export const assignTeacherSchema = z.object({
  course_id: z.string().uuid({ message: "Selecciona un curso." }),
  teacher_id: z.string().uuid({ message: "Selecciona un profesor." }),
});

export const assignStudentSchema = z.object({
  group_id: z.string().uuid({ message: "Selecciona un grupo." }),
  student_id: z.string().uuid({ message: "Selecciona un estudiante." }),
});

// ----------------------------------------------------------------
// Rúbricas
// ----------------------------------------------------------------

export const rubricDimensionSchema = z.object({
  id: z.string().uuid().optional(), // sin id = dimensión nueva
  name: z.string().min(3, "Escribe el nombre de la dimensión."),
  description: z.string().trim().optional().or(z.literal("")),
  default_weight: z.coerce
    .number()
    .min(0, "El peso no puede ser negativo.")
    .max(10, "El peso máximo es 10."),
  is_active: z.boolean(),
});

export const rubricSaveSchema = z.object({
  template_id: z.string().uuid(),
  description: z.string().trim().optional().or(z.literal("")),
  level_descriptors: z.object({
    insuficiente: z.string().min(10, "Describe el nivel insuficiente."),
    basico: z.string().min(10, "Describe el nivel básico."),
    adecuado: z.string().min(10, "Describe el nivel adecuado."),
    excelente: z.string().min(10, "Describe el nivel excelente."),
  }),
  dimensions: z
    .array(rubricDimensionSchema)
    .min(1, "La rúbrica necesita al menos una dimensión."),
});
export type RubricSaveInput = z.infer<typeof rubricSaveSchema>;

// ----------------------------------------------------------------
// Configuración del sistema y límites de consumo
// ----------------------------------------------------------------

export const systemSettingsSchema = z.object({
  low_performance_threshold: z.coerce
    .number()
    .int()
    .min(0)
    .max(100, "Debe ser un porcentaje entre 0 y 100."),
  activity_closing_warning_hours: z.coerce.number().int().min(1).max(168),
  llm_max_retries: z.coerce.number().int().min(0).max(5),
});
export type SystemSettingsInput = z.infer<typeof systemSettingsSchema>;

export const geminiKeySchema = z.object({
  api_key: z.string().min(20, "La clave no parece válida."),
});

export const limitCreateSchema = z
  .object({
    scope: z.enum(["usuario", "curso", "actividad"], {
      message: "Selecciona el alcance.",
    }),
    scope_id: z.string().uuid().optional().or(z.literal("")),
    period: z.enum(["diario", "mensual", "total"], {
      message: "Selecciona el periodo.",
    }),
    max_calls: z.coerce
      .number()
      .int()
      .min(0, "Debe ser 0 o mayor.")
      .max(1000000),
  })
  .transform((v) => ({ ...v, scope_id: v.scope_id || null }));
export type LimitCreateInput = z.input<typeof limitCreateSchema>;
