-- ============================================================================
-- Aula Clínica - ProfundaMente IA
-- Migración 00001: Esquema base (extensiones, enums, tablas, índices, triggers)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- ENUMERACIONES
-- ============================================================================

create type user_role as enum ('admin', 'profesor', 'estudiante');
create type user_status as enum ('activo', 'inactivo');
create type formation_level as enum ('semiologia', 'medicina_interna');
create type content_status as enum ('borrador', 'publicado', 'archivado');
create type case_difficulty as enum ('basico', 'intermedio', 'avanzado');
create type case_type as enum (
  'prototipico', 'atipico', 'con_distractores', 'comparativo', 'trampa_cognitiva'
);
create type activity_status as enum (
  'borrador', 'programada', 'abierta', 'cerrada', 'archivada'
);
create type submission_status as enum (
  'no_iniciada', 'en_progreso', 'enviada', 'evaluada', 'cerrada'
);
create type stage_response_status as enum (
  'borrador', 'enviada', 'en_evaluacion', 'evaluada', 'pendiente_evaluacion'
);
create type evaluation_level as enum ('insuficiente', 'basico', 'adecuado', 'excelente');
create type confidence_level as enum ('baja', 'media', 'alta');
create type llm_call_type as enum ('evaluacion_etapa', 'evaluacion_final');
create type llm_call_status as enum ('exitosa', 'error', 'bloqueada_por_limite');
create type notification_type as enum (
  'actividad_asignada', 'actividad_por_cerrar', 'actividad_evaluada',
  'curso_asignado', 'bajo_desempeno', 'bandera_seguridad', 'evaluacion_pendiente'
);
create type export_format as enum ('csv', 'excel', 'json', 'pdf');
create type export_kind as enum (
  'calificaciones_estudiante', 'calificaciones_dimension', 'respuestas_completas',
  'retroalimentacion_ia', 'actividades_completadas', 'estadisticas_grupo',
  'datos_anonimizados', 'pdf_individual'
);
create type limit_scope as enum ('usuario', 'curso', 'actividad');
create type limit_period as enum ('diario', 'mensual', 'total');

-- Las 15 etapas fijas del caso (sección 10 de la especificación)
create type stage_key as enum (
  'caso_inicial',                      -- 1
  'identificacion_problema',           -- 2
  'representacion_inicial',            -- 3
  'hipotesis_iniciales',               -- 4
  'datos_favor_contra',                -- 5
  'hallazgos_discriminantes',          -- 6
  'informacion_adicional',             -- 7
  'integracion_fisiopatologica',       -- 8
  'diferencial_priorizado',            -- 9
  'diagnostico_mas_probable',          -- 10
  'diagnostico_peligroso',             -- 11
  'plan_inicial',                      -- 12 (en semiología: siguiente paso semiológico)
  'reflexion_metacognitiva',           -- 13
  'pregunta_autoaprendizaje',          -- 14
  'cierre'                             -- 15
);

create type audit_action as enum (
  'inicio_sesion', 'usuario_creado', 'usuario_editado',
  'illness_script_creado', 'illness_script_editado', 'illness_script_publicado',
  'caso_creado', 'caso_editado', 'caso_publicado',
  'actividad_creada', 'actividad_asignada', 'actividad_cerrada',
  'respuesta_enviada', 'evaluacion_ia', 'error_evaluacion_ia',
  'exportacion', 'pdf_generado', 'configuracion_cambiada'
);

-- ============================================================================
-- FUNCIÓN UTILITARIA: updated_at automático
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- ============================================================================
-- 1. PERFILES (extiende auth.users)
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role user_role not null default 'estudiante',
  institutional_code text,                      -- Código institucional o ID
  status user_status not null default 'activo',
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_profiles_role on public.profiles(role);
create index idx_profiles_status on public.profiles(status);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2-6. ESTRUCTURA ACADÉMICA
-- ============================================================================

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text,
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger trg_institutions_updated before update on public.institutions
  for each row execute function public.set_updated_at();

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_programs_institution on public.programs(institution_id);
create trigger trg_programs_updated before update on public.programs
  for each row execute function public.set_updated_at();

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  name text not null,
  formation_level formation_level not null,     -- semiologia | medicina_interna
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_courses_program on public.courses(program_id);
create trigger trg_courses_updated before update on public.courses
  for each row execute function public.set_updated_at();

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null,                            -- p. ej. "Grupo 2026-1"
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_groups_course on public.groups(course_id);
create trigger trg_groups_updated before update on public.groups
  for each row execute function public.set_updated_at();

create table public.course_teachers (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (course_id, teacher_id)
);
create index idx_course_teachers_teacher on public.course_teachers(teacher_id);

create table public.group_students (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (group_id, student_id)
);
create index idx_group_students_student on public.group_students(student_id);
create index idx_group_students_group on public.group_students(group_id);

-- ============================================================================
-- 8-9. ILLNESS SCRIPTS (cabecera + versiones inmutables)
-- ============================================================================

create table public.illness_scripts (
  id uuid primary key default gen_random_uuid(),
  status content_status not null default 'borrador',
  current_version int not null default 1,
  is_demo boolean not null default false,
  created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger trg_illness_scripts_updated before update on public.illness_scripts
  for each row execute function public.set_updated_at();

-- Contenido versionado: al editar un script publicado se inserta nueva fila.
create table public.illness_script_versions (
  id uuid primary key default gen_random_uuid(),
  illness_script_id uuid not null references public.illness_scripts(id) on delete cascade,
  version int not null,
  name text not null,
  formation_level formation_level not null,
  teaching_objective text,            -- Objetivo docente
  clinical_context text,              -- Contexto clínico típico
  predisposing_factors text,          -- Factores predisponentes
  pathophysiology text,               -- Fisiopatología esencial
  frequent_manifestations text,       -- Manifestaciones clínicas frecuentes
  key_semiologic_findings text,       -- Hallazgos semiológicos clave
  discriminating_findings text,       -- Hallazgos discriminantes
  probability_reducing_findings text, -- Hallazgos que disminuyen probabilidad
  priority_differentials text,        -- Diagnósticos diferenciales prioritarios
  model_problem_representation text,  -- Representación del problema modelo
  frequent_cognitive_errors text,     -- Errores cognitivos frecuentes
  guiding_questions text,             -- Preguntas orientadoras
  is_published boolean not null default false,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (illness_script_id, version)
);
create index idx_isv_script on public.illness_script_versions(illness_script_id);

-- ============================================================================
-- 10-12. CASOS CLÍNICOS (cabecera + versiones + etapas)
-- ============================================================================

create table public.clinical_cases (
  id uuid primary key default gen_random_uuid(),
  illness_script_id uuid not null references public.illness_scripts(id) on delete restrict,
  status content_status not null default 'borrador',
  current_version int not null default 1,
  duplicated_from uuid references public.clinical_cases(id),
  is_demo boolean not null default false,
  created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_cases_script on public.clinical_cases(illness_script_id);
create trigger trg_clinical_cases_updated before update on public.clinical_cases
  for each row execute function public.set_updated_at();

create table public.clinical_case_versions (
  id uuid primary key default gen_random_uuid(),
  clinical_case_id uuid not null references public.clinical_cases(id) on delete cascade,
  illness_script_version_id uuid not null references public.illness_script_versions(id) on delete restrict,
  version int not null,
  title text not null,
  difficulty case_difficulty not null default 'basico',
  case_type case_type not null default 'prototipico',
  chief_complaint text,               -- Motivo de consulta
  present_illness text,               -- Enfermedad actual
  relevant_history text,              -- Antecedentes relevantes
  medications text,
  vital_signs jsonb,                  -- {"fc":..., "fr":..., "ta":..., "temp":..., "sato2":...}
  initial_physical_exam text,
  progressive_information jsonb,      -- [{"orden":1,"titulo":"","contenido":""}]
  available_paraclinics jsonb,        -- [{"nombre":"","resultado":"","disponible_en_etapa":7}]
  expected_main_diagnosis text,
  expected_differentials text,
  expected_discriminating_findings text,
  expected_cognitive_biases text,
  teacher_model_feedback text,        -- Retroalimentación modelo del profesor
  is_published boolean not null default false,
  fictional_confirmed boolean not null default true,  -- Casos siempre ficticios
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (clinical_case_id, version)
);
create index idx_ccv_case on public.clinical_case_versions(clinical_case_id);
create index idx_ccv_script_version on public.clinical_case_versions(illness_script_version_id);

-- Etapas fijas: 15 filas por versión de caso.
create table public.case_stages (
  id uuid primary key default gen_random_uuid(),
  case_version_id uuid not null references public.clinical_case_versions(id) on delete cascade,
  stage_key stage_key not null,
  stage_order smallint not null check (stage_order between 1 and 15),
  instruction text not null default '',          -- Enunciado para el estudiante
  revealed_information text,                     -- Información revelada en esta etapa
  expected_answer text,                          -- Respuesta esperada
  evaluation_criteria text,                      -- Criterios específicos (editables por profesor)
  model_feedback text,                           -- Retroalimentación modelo opcional
  max_score numeric(5,2) not null default 4,
  weight numeric(5,2) not null default 1,        -- Peso de la etapa en el total
  requires_response boolean not null default true, -- caso_inicial y cierre pueden no requerirla
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_version_id, stage_key),
  unique (case_version_id, stage_order)
);
create index idx_case_stages_version on public.case_stages(case_version_id);
create trigger trg_case_stages_updated before update on public.case_stages
  for each row execute function public.set_updated_at();

-- Dimensiones de rúbrica evaluadas en cada etapa (integridad referencial)
create table public.case_stage_dimensions (
  id uuid primary key default gen_random_uuid(),
  case_stage_id uuid not null references public.case_stages(id) on delete cascade,
  dimension_id uuid not null, -- FK añadida tras crear rubric_dimensions
  unique (case_stage_id, dimension_id)
);

-- ============================================================================
-- 16-18. RÚBRICAS
-- ============================================================================

create table public.rubric_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  formation_level formation_level,    -- null = rúbrica general (12 dimensiones)
  description text,
  level_descriptors jsonb not null default '{
    "insuficiente": "Respuesta ausente, incorrecta, incoherente o no justificada.",
    "basico": "Respuesta parcialmente correcta, pero incompleta, superficial o poco discriminante.",
    "adecuado": "Respuesta correcta, pertinente y con justificación clínica aceptable.",
    "excelente": "Respuesta clara, jerarquizada, discriminante, reflexiva y bien argumentada."
  }'::jsonb,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_rubric_templates_updated before update on public.rubric_templates
  for each row execute function public.set_updated_at();

create table public.rubric_dimensions (
  id uuid primary key default gen_random_uuid(),
  rubric_template_id uuid not null references public.rubric_templates(id) on delete cascade,
  code text not null,                  -- p. ej. 'identificacion_problema'
  name text not null,
  description text,
  default_weight numeric(5,2) not null default 1,
  dimension_order smallint not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rubric_template_id, code)
);
create index idx_rubric_dims_template on public.rubric_dimensions(rubric_template_id);
create trigger trg_rubric_dimensions_updated before update on public.rubric_dimensions
  for each row execute function public.set_updated_at();

alter table public.case_stage_dimensions
  add constraint fk_csd_dimension
  foreign key (dimension_id) references public.rubric_dimensions(id) on delete cascade;

-- ============================================================================
-- 13-15. ACTIVIDADES
-- ============================================================================

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null,
  description text,
  rubric_template_id uuid references public.rubric_templates(id),
  opens_at timestamptz,
  closes_at timestamptz,
  time_limit_minutes int,              -- Tiempo límite opcional por caso
  allow_late_submissions boolean not null default false,
  results_visibility text not null default 'inmediata'
    check (results_visibility in ('inmediata', 'al_cierre')),
  status activity_status not null default 'borrador',
  is_demo boolean not null default false,
  created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create index idx_activities_course on public.activities(course_id);
create index idx_activities_status on public.activities(status);
create index idx_activities_closes on public.activities(closes_at) where status = 'abierta';
create trigger trg_activities_updated before update on public.activities
  for each row execute function public.set_updated_at();

-- Casos asignados a la actividad (apuntan a una VERSIÓN concreta e inmutable)
create table public.activity_cases (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  case_version_id uuid not null references public.clinical_case_versions(id) on delete restrict,
  case_order smallint not null default 1,
  created_at timestamptz not null default now(),
  unique (activity_id, case_version_id)
);
create index idx_activity_cases_activity on public.activity_cases(activity_id);

create table public.activity_groups (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (activity_id, group_id)
);
create index idx_activity_groups_group on public.activity_groups(group_id);

-- Pesos de dimensiones configurados por el profesor para la actividad
create table public.activity_rubric_weights (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  dimension_id uuid not null references public.rubric_dimensions(id) on delete cascade,
  weight numeric(5,2) not null default 1 check (weight >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (activity_id, dimension_id)
);
create trigger trg_arw_updated before update on public.activity_rubric_weights
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 19-22. ENTREGAS, RESPUESTAS Y EVALUACIONES
-- ============================================================================

-- Una entrega por estudiante y caso de actividad (intento único)
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  activity_case_id uuid not null references public.activity_cases(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status submission_status not null default 'no_iniciada',
  current_stage_order smallint not null default 1,
  started_at timestamptz,
  submitted_at timestamptz,
  time_spent_seconds int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (activity_case_id, student_id)          -- Regla: un solo intento
);
create index idx_submissions_student on public.submissions(student_id);
create index idx_submissions_activity_case on public.submissions(activity_case_id);
create index idx_submissions_status on public.submissions(status);
create trigger trg_submissions_updated before update on public.submissions
  for each row execute function public.set_updated_at();

create table public.stage_responses (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  case_stage_id uuid not null references public.case_stages(id) on delete restrict,
  status stage_response_status not null default 'borrador',
  draft_text text,                     -- Borrador conservado ante desconexión
  response_text text,                  -- Respuesta definitiva (bloqueada al enviar)
  auto_submitted boolean not null default false,  -- Enviada por fin de tiempo
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (submission_id, case_stage_id)
);
create index idx_stage_responses_submission on public.stage_responses(submission_id);
create index idx_stage_responses_pending on public.stage_responses(status)
  where status = 'pendiente_evaluacion';
create trigger trg_stage_responses_updated before update on public.stage_responses
  for each row execute function public.set_updated_at();

create table public.stage_evaluations (
  id uuid primary key default gen_random_uuid(),
  stage_response_id uuid not null references public.stage_responses(id) on delete cascade,
  model_used text not null,
  prompt_version text not null,        -- Versión del prompt en código (no se guarda el prompt)
  score numeric(5,2) not null,
  level evaluation_level not null,
  dimension_scores jsonb not null,     -- [{dimension_id, dimension_name, score, level, justification, recommendation}]
  strengths jsonb not null default '[]'::jsonb,
  improvement_areas jsonb not null default '[]'::jsonb,
  missed_clinical_data jsonb not null default '[]'::jsonb,
  guiding_question text,
  formative_feedback text,
  safety_flags jsonb not null default '[]'::jsonb,
  has_safety_flag boolean generated always as (jsonb_array_length(safety_flags) > 0) stored,
  confidence confidence_level,
  raw_response jsonb,                  -- Respuesta JSON estructurada de Gemini
  retry_count int not null default 0,
  evaluated_at timestamptz not null default now(),
  unique (stage_response_id)
);
create index idx_stage_evals_safety on public.stage_evaluations(has_safety_flag)
  where has_safety_flag = true;

create table public.final_evaluations (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  model_used text not null,
  prompt_version text not null,
  final_score numeric(6,2) not null,
  final_percentage numeric(5,2) not null,
  global_level evaluation_level not null,
  dimension_summary jsonb not null,    -- [{dimension_id, dimension_name, weighted_score, level, summary_feedback}]
  main_strengths jsonb not null default '[]'::jsonb,
  priority_improvement_areas jsonb not null default '[]'::jsonb,
  study_recommendations jsonb not null default '[]'::jsonb,
  comparison_with_expected_reasoning text,
  probable_cognitive_biases jsonb not null default '[]'::jsonb,
  teacher_recommendation text,
  student_feedback text,
  pdf_summary_text text,
  raw_response jsonb,
  retry_count int not null default 0,
  evaluated_at timestamptz not null default now(),
  unique (submission_id)
);

-- ============================================================================
-- 23. REGISTRO DE USO DEL LLM
-- ============================================================================

create table public.llm_usage_logs (
  id uuid primary key default gen_random_uuid(),
  call_type llm_call_type not null,
  call_status llm_call_status not null,
  model_used text not null,
  prompt_version text,
  user_id uuid references public.profiles(id),
  course_id uuid references public.courses(id),
  activity_id uuid references public.activities(id),
  clinical_case_id uuid references public.clinical_cases(id),
  submission_id uuid references public.submissions(id),
  stage_response_id uuid references public.stage_responses(id),
  chars_sent int,
  chars_received int,
  tokens_input int,
  tokens_output int,
  estimated_cost_usd numeric(10,6),
  retry_number int not null default 0,
  error_message text,
  created_at timestamptz not null default now()
);
create index idx_llm_logs_user on public.llm_usage_logs(user_id, created_at);
create index idx_llm_logs_course on public.llm_usage_logs(course_id, created_at);
create index idx_llm_logs_activity on public.llm_usage_logs(activity_id, created_at);

-- ============================================================================
-- 24-29. NOTIFICACIONES, AUDITORÍA, EXPORTACIONES, PDF, CONFIGURACIÓN, LÍMITES
-- ============================================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type notification_type not null,
  title text not null,
  body text,
  link_path text,                      -- Ruta interna a la que dirige
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_notifications_user on public.notifications(user_id, is_read, created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action audit_action not null,
  entity_type text,
  entity_id uuid,
  details jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);
create index idx_audit_actor on public.audit_logs(actor_id, created_at desc);
create index idx_audit_action on public.audit_logs(action, created_at desc);

create table public.exports (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles(id),
  kind export_kind not null,
  format export_format not null,
  filters jsonb,                       -- curso, actividad, fechas...
  row_count int,
  storage_path text,                   -- Ruta en Supabase Storage si se persiste
  is_anonymized boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_exports_user on public.exports(requested_by, created_at desc);

create table public.pdf_reports (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  generated_by uuid not null references public.profiles(id),
  storage_path text not null,          -- bucket: pdf-reports
  created_at timestamptz not null default now()
);
create index idx_pdf_reports_submission on public.pdf_reports(submission_id);

create table public.system_settings (
  key text primary key,                -- p. ej. 'gemini_model', 'low_performance_threshold'
  value jsonb not null,
  description text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create trigger trg_system_settings_updated before update on public.system_settings
  for each row execute function public.set_updated_at();

create table public.consumption_limits (
  id uuid primary key default gen_random_uuid(),
  scope limit_scope not null,
  scope_id uuid,                       -- profile/course/activity; null = límite por defecto del scope
  period limit_period not null default 'mensual',
  max_calls int not null check (max_calls >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (scope, scope_id, period)
);
create trigger trg_consumption_limits_updated before update on public.consumption_limits
  for each row execute function public.set_updated_at();

-- ============================================================================
-- FUNCIONES DE NEGOCIO
-- ============================================================================

-- Cierre automático de actividades (invocar desde Vercel Cron o pg_cron)
create or replace function public.close_due_activities()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  update public.activities
     set status = 'cerrada'
   where status = 'abierta' and closes_at is not null and closes_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end; $$;

-- Apertura automática de actividades programadas
create or replace function public.open_scheduled_activities()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  update public.activities
     set status = 'abierta'
   where status = 'programada' and opens_at is not null and opens_at <= now()
     and (closes_at is null or closes_at > now());
  get diagnostics v_count = row_count;
  return v_count;
end; $$;

-- Vista de exportación anonimizada (sección 22): sin nombre, correo ni código.
-- ID anónimo estable derivado por hash del UUID del estudiante.
create or replace view public.v_anonymized_research_data
with (security_invoker = false) as
select
  encode(digest(s.student_id::text || 'aula-clinica-salt', 'sha256'), 'hex') as anonymous_student_id,
  c.name  as course,
  g.name  as group_name,
  c.formation_level,
  a.name  as activity,
  ccv.title as case_title,
  ccv.case_type,
  ccv.difficulty,
  isv.name as illness_script,
  ds.elem->>'dimension_id'   as dimension_id,
  ds.elem->>'dimension_name' as dimension_name,
  (ds.elem->>'score')::numeric as dimension_score,
  ds.elem->>'level'          as dimension_level,
  se.evaluated_at::date      as evaluation_date,
  s.time_spent_seconds
from public.stage_evaluations se
join public.stage_responses sr on sr.id = se.stage_response_id
join public.submissions s on s.id = sr.submission_id
join public.activity_cases ac on ac.id = s.activity_case_id
join public.activities a on a.id = ac.activity_id
join public.courses c on c.id = a.course_id
join public.clinical_case_versions ccv on ccv.id = ac.case_version_id
join public.illness_script_versions isv on isv.id = ccv.illness_script_version_id
left join public.activity_groups ag on ag.activity_id = a.id
left join public.groups g on g.id = ag.group_id
cross join lateral jsonb_array_elements(se.dimension_scores) as ds(elem);

comment on view public.v_anonymized_research_data is
  'Exportación anonimizada para investigación educativa. No contiene identificadores directos.';

-- La vista corre con privilegios del propietario (omite RLS): se restringe
-- para que SOLO el servidor (service_role) pueda consultarla. La exportación
-- desde la app valida server-side que quien la solicita sea admin o profesor.
revoke all on public.v_anonymized_research_data from anon, authenticated;
grant select on public.v_anonymized_research_data to service_role;
