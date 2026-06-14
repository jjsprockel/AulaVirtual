-- ============================================================================
-- Aula Clínica - ProfundaMente IA
-- Migración 00002: Funciones de seguridad y políticas RLS
-- ============================================================================
-- Estrategia:
--   * Funciones SECURITY DEFINER para evitar recursión de RLS y centralizar
--     las reglas de pertenencia (rol, profesor de curso, estudiante de grupo).
--   * Las mutaciones complejas (evaluaciones IA, exportaciones, PDFs, cron)
--     las ejecuta el servidor con la service_role key, que omite RLS, PERO
--     siempre tras validación server-side de permisos en el código.
--   * RLS protege la lectura/escritura directa desde el cliente (anon key).
-- ============================================================================

-- ------------------------------------------------------------------
-- Funciones auxiliares de autorización
-- ------------------------------------------------------------------

-- Nota: no usar "current_role" (palabra reservada de SQL)
create or replace function public.my_role()
returns user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'activo';
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'activo'
  );
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'profesor' and status = 'activo'
  );
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and status = 'activo'
  );
$$;

create or replace function public.is_teacher_of_course(p_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.course_teachers ct
    join public.profiles p on p.id = ct.teacher_id
    where ct.course_id = p_course and ct.teacher_id = auth.uid()
      and p.status = 'activo'
  );
$$;

create or replace function public.is_student_of_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_students gs
    where gs.group_id = p_group and gs.student_id = auth.uid()
  );
$$;

create or replace function public.is_student_of_course(p_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_students gs
    join public.groups g on g.id = gs.group_id
    where g.course_id = p_course and gs.student_id = auth.uid()
  );
$$;

-- ¿La actividad está asignada a un grupo del estudiante actual?
create or replace function public.activity_assigned_to_me(p_activity uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.activity_groups ag
    join public.group_students gs on gs.group_id = ag.group_id
    where ag.activity_id = p_activity and gs.student_id = auth.uid()
  );
$$;

-- ¿El profesor actual es dueño del curso de la actividad?
create or replace function public.is_teacher_of_activity(p_activity uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.activities a
    join public.course_teachers ct on ct.course_id = a.course_id
    where a.id = p_activity and ct.teacher_id = auth.uid()
  );
$$;

-- ¿La submission pertenece a una actividad de un curso del profesor actual?
create or replace function public.is_teacher_of_submission(p_submission uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.submissions s
    join public.activity_cases ac on ac.id = s.activity_case_id
    join public.activities a on a.id = ac.activity_id
    join public.course_teachers ct on ct.course_id = a.course_id
    where s.id = p_submission and ct.teacher_id = auth.uid()
  );
$$;

-- ¿La etapa ya fue alcanzada por la submission del estudiante? (revelación progresiva)
create or replace function public.stage_unlocked_for_me(p_stage uuid, p_submission uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.case_stages cs
    join public.submissions s on s.id = p_submission
    where cs.id = p_stage
      and s.student_id = auth.uid()
      and cs.stage_order <= s.current_stage_order
  );
$$;

-- ------------------------------------------------------------------
-- Activar RLS en todas las tablas
-- ------------------------------------------------------------------

alter table public.profiles                 enable row level security;
alter table public.institutions             enable row level security;
alter table public.programs                 enable row level security;
alter table public.courses                  enable row level security;
alter table public.groups                   enable row level security;
alter table public.course_teachers          enable row level security;
alter table public.group_students           enable row level security;
alter table public.illness_scripts          enable row level security;
alter table public.illness_script_versions  enable row level security;
alter table public.clinical_cases           enable row level security;
alter table public.clinical_case_versions   enable row level security;
alter table public.case_stages              enable row level security;
alter table public.case_stage_dimensions    enable row level security;
alter table public.rubric_templates         enable row level security;
alter table public.rubric_dimensions        enable row level security;
alter table public.activities               enable row level security;
alter table public.activity_cases           enable row level security;
alter table public.activity_groups          enable row level security;
alter table public.activity_rubric_weights  enable row level security;
alter table public.submissions              enable row level security;
alter table public.stage_responses          enable row level security;
alter table public.stage_evaluations        enable row level security;
alter table public.final_evaluations        enable row level security;
alter table public.llm_usage_logs           enable row level security;
alter table public.notifications            enable row level security;
alter table public.audit_logs               enable row level security;
alter table public.exports                  enable row level security;
alter table public.pdf_reports              enable row level security;
alter table public.system_settings          enable row level security;
alter table public.consumption_limits       enable row level security;

-- ------------------------------------------------------------------
-- PROFILES
-- ------------------------------------------------------------------
create policy "perfil propio: leer" on public.profiles
  for select using (id = auth.uid());
create policy "admin: gestionar perfiles" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());
create policy "profesor: ver perfiles de sus estudiantes" on public.profiles
  for select using (
    public.is_teacher() and exists (
      select 1 from public.group_students gs
      join public.groups g on g.id = gs.group_id
      join public.course_teachers ct on ct.course_id = g.course_id
      where gs.student_id = profiles.id and ct.teacher_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------
-- ESTRUCTURA ACADÉMICA (institutions, programs, courses, groups)
-- Lectura: cualquier usuario activo (datos no sensibles, necesarios para navegar).
-- Escritura: solo admin.
-- ------------------------------------------------------------------
create policy "leer instituciones" on public.institutions for select using (public.is_active_user());
create policy "admin instituciones" on public.institutions for all
  using (public.is_admin()) with check (public.is_admin());

create policy "leer programas" on public.programs for select using (public.is_active_user());
create policy "admin programas" on public.programs for all
  using (public.is_admin()) with check (public.is_admin());

create policy "leer cursos propios" on public.courses for select using (
  public.is_admin()
  or public.is_teacher_of_course(id)
  or public.is_student_of_course(id)
);
create policy "admin cursos" on public.courses for all
  using (public.is_admin()) with check (public.is_admin());

create policy "leer grupos propios" on public.groups for select using (
  public.is_admin()
  or public.is_teacher_of_course(course_id)
  or public.is_student_of_group(id)
);
create policy "admin grupos" on public.groups for all
  using (public.is_admin()) with check (public.is_admin());

create policy "leer asignaciones docentes" on public.course_teachers for select using (
  public.is_admin() or teacher_id = auth.uid()
);
create policy "admin asignaciones docentes" on public.course_teachers for all
  using (public.is_admin()) with check (public.is_admin());

create policy "leer matriculas" on public.group_students for select using (
  public.is_admin()
  or student_id = auth.uid()
  or exists (
    select 1 from public.groups g
    where g.id = group_students.group_id and public.is_teacher_of_course(g.course_id)
  )
);
create policy "admin matriculas" on public.group_students for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------
-- ILLNESS SCRIPTS
-- Visibles para TODOS los profesores (regla 29.13). NUNCA para estudiantes
-- (regla 29.7: el estudiante no ve el illness script).
-- ------------------------------------------------------------------
create policy "scripts: leer (admin y profesores)" on public.illness_scripts
  for select using (public.is_admin() or public.is_teacher());
create policy "scripts: crear (profesores)" on public.illness_scripts
  for insert with check ((public.is_teacher() or public.is_admin()) and created_by = auth.uid());
create policy "scripts: editar (autor o admin)" on public.illness_scripts
  for update using (public.is_admin() or (public.is_teacher() and created_by = auth.uid()));
create policy "scripts: borrar (admin)" on public.illness_scripts
  for delete using (public.is_admin());

create policy "versiones script: leer" on public.illness_script_versions
  for select using (public.is_admin() or public.is_teacher());
create policy "versiones script: crear" on public.illness_script_versions
  for insert with check (
    (public.is_admin() or public.is_teacher()) and created_by = auth.uid()
  );
-- Las versiones publicadas son inmutables: solo se permite actualizar borradores propios.
create policy "versiones script: editar borrador propio" on public.illness_script_versions
  for update using (
    (public.is_admin() or created_by = auth.uid()) and is_published = false
  );

-- ------------------------------------------------------------------
-- CASOS CLÍNICOS (misma visibilidad que los scripts)
-- ------------------------------------------------------------------
create policy "casos: leer (admin y profesores)" on public.clinical_cases
  for select using (public.is_admin() or public.is_teacher());
create policy "casos: crear" on public.clinical_cases
  for insert with check ((public.is_teacher() or public.is_admin()) and created_by = auth.uid());
create policy "casos: editar (autor o admin)" on public.clinical_cases
  for update using (public.is_admin() or (public.is_teacher() and created_by = auth.uid()));
create policy "casos: borrar (admin)" on public.clinical_cases
  for delete using (public.is_admin());

create policy "versiones caso: leer (docentes)" on public.clinical_case_versions
  for select using (public.is_admin() or public.is_teacher());
create policy "versiones caso: crear" on public.clinical_case_versions
  for insert with check (
    (public.is_admin() or public.is_teacher()) and created_by = auth.uid()
  );
create policy "versiones caso: editar borrador propio" on public.clinical_case_versions
  for update using (
    (public.is_admin() or created_by = auth.uid()) and is_published = false
  );

-- ------------------------------------------------------------------
-- ETAPAS DEL CASO: revelación progresiva
-- El estudiante SOLO ve etapas con stage_order <= su etapa actual, y solo
-- de casos asignados a sus grupos. El cliente nunca recibe expected_answer
-- ni model_feedback: esas columnas se leen únicamente en servidor
-- (service_role) para construir la evaluación.
-- ------------------------------------------------------------------
create policy "etapas: docentes" on public.case_stages
  for select using (public.is_admin() or public.is_teacher());
create policy "etapas: editar (autor del caso o admin)" on public.case_stages
  for all using (
    public.is_admin() or exists (
      select 1 from public.clinical_case_versions ccv
      where ccv.id = case_stages.case_version_id
        and ccv.created_by = auth.uid() and ccv.is_published = false
    )
  );
create policy "etapas: estudiante ve etapas desbloqueadas" on public.case_stages
  for select using (
    exists (
      select 1
      from public.submissions s
      join public.activity_cases ac on ac.id = s.activity_case_id
      where s.student_id = auth.uid()
        and ac.case_version_id = case_stages.case_version_id
        and case_stages.stage_order <= s.current_stage_order
    )
  );

create policy "etapa-dimensiones: leer" on public.case_stage_dimensions
  for select using (public.is_active_user());
create policy "etapa-dimensiones: gestionar" on public.case_stage_dimensions
  for all using (public.is_admin() or public.is_teacher())
  with check (public.is_admin() or public.is_teacher());

-- IMPORTANTE: clinical_case_versions contiene columnas "solución"
-- (expected_main_diagnosis, teacher_model_feedback...). El estudiante NO tiene
-- política select sobre clinical_case_versions: la información del caso que ve
-- llega exclusivamente vía case_stages.revealed_information y los campos
-- básicos expuestos por el servidor.

-- ------------------------------------------------------------------
-- RÚBRICAS
-- ------------------------------------------------------------------
create policy "rubricas: leer" on public.rubric_templates for select using (public.is_active_user());
create policy "rubricas: admin" on public.rubric_templates for all
  using (public.is_admin()) with check (public.is_admin());

create policy "dimensiones: leer" on public.rubric_dimensions for select using (public.is_active_user());
create policy "dimensiones: admin" on public.rubric_dimensions for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------
-- ACTIVIDADES
-- ------------------------------------------------------------------
create policy "actividades: admin" on public.activities for all
  using (public.is_admin()) with check (public.is_admin());
create policy "actividades: profesor de su curso" on public.activities
  for all using (public.is_teacher_of_course(course_id))
  with check (public.is_teacher_of_course(course_id) and created_by = auth.uid());
create policy "actividades: estudiante asignado (no borradores)" on public.activities
  for select using (
    status in ('programada', 'abierta', 'cerrada')
    and public.activity_assigned_to_me(id)
  );

create policy "actividad-casos: docentes" on public.activity_cases
  for all using (public.is_admin() or public.is_teacher_of_activity(activity_id))
  with check (public.is_admin() or public.is_teacher_of_activity(activity_id));
create policy "actividad-casos: estudiante asignado" on public.activity_cases
  for select using (public.activity_assigned_to_me(activity_id));

create policy "actividad-grupos: docentes" on public.activity_groups
  for all using (public.is_admin() or public.is_teacher_of_activity(activity_id))
  with check (public.is_admin() or public.is_teacher_of_activity(activity_id));
create policy "actividad-grupos: estudiante de ese grupo" on public.activity_groups
  for select using (public.is_student_of_group(group_id));

create policy "pesos rubrica: docentes" on public.activity_rubric_weights
  for all using (public.is_admin() or public.is_teacher_of_activity(activity_id))
  with check (public.is_admin() or public.is_teacher_of_activity(activity_id));
create policy "pesos rubrica: estudiante asignado lee" on public.activity_rubric_weights
  for select using (public.activity_assigned_to_me(activity_id));

-- ------------------------------------------------------------------
-- ENTREGAS Y RESPUESTAS
-- Regla 29.14: los estudiantes solo ven su propio desempeño.
-- Regla 24.6: las respuestas estudiantiles no se exponen públicamente.
-- ------------------------------------------------------------------
create policy "entregas: estudiante propia" on public.submissions
  for select using (student_id = auth.uid());
create policy "entregas: estudiante crea la suya" on public.submissions
  for insert with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.activity_cases ac
      join public.activities a on a.id = ac.activity_id
      where ac.id = submissions.activity_case_id
        and a.status = 'abierta'
        and public.activity_assigned_to_me(a.id)
    )
  );
-- SEGURIDAD (revelación progresiva): el estudiante NO tiene política de
-- UPDATE sobre submissions. Si la tuviera, podría auto-avanzar
-- current_stage_order desde el cliente y desbloquear etapas futuras.
-- Iniciar el intento usa el INSERT (validado); el paso a "en_progreso",
-- el avance de etapa y los cambios de estado los hace SOLO el servidor
-- (service_role) tras validar permisos.
create policy "entregas: docentes leen" on public.submissions
  for select using (public.is_admin() or public.is_teacher_of_submission(id));

create policy "respuestas: estudiante propias" on public.stage_responses
  for select using (
    exists (select 1 from public.submissions s
            where s.id = stage_responses.submission_id and s.student_id = auth.uid())
  );
create policy "respuestas: estudiante crea borrador en etapa desbloqueada" on public.stage_responses
  for insert with check (
    status = 'borrador'
    and public.stage_unlocked_for_me(case_stage_id, submission_id)
  );
-- Bloqueo de respuestas enviadas (regla 29.3): el estudiante solo edita
-- borradores Y solo puede dejarlos como borradores. El paso a "enviada"
-- (y los estados de evaluación) es exclusivo del servidor (service_role),
-- de modo que ni siquiera con la anon key se puede forjar un estado.
create policy "respuestas: estudiante edita solo borrador" on public.stage_responses
  for update using (
    status = 'borrador'
    and exists (select 1 from public.submissions s
                where s.id = stage_responses.submission_id and s.student_id = auth.uid())
  )
  with check (status = 'borrador');
create policy "respuestas: docentes leen" on public.stage_responses
  for select using (public.is_admin() or public.is_teacher_of_submission(submission_id));

create policy "evaluaciones etapa: estudiante propias" on public.stage_evaluations
  for select using (
    exists (
      select 1 from public.stage_responses sr
      join public.submissions s on s.id = sr.submission_id
      where sr.id = stage_evaluations.stage_response_id and s.student_id = auth.uid()
    )
  );
create policy "evaluaciones etapa: docentes leen" on public.stage_evaluations
  for select using (
    public.is_admin() or exists (
      select 1 from public.stage_responses sr
      where sr.id = stage_evaluations.stage_response_id
        and public.is_teacher_of_submission(sr.submission_id)
    )
  );
-- INSERT/UPDATE de evaluaciones: solo service_role (servidor), sin política.

create policy "evaluacion final: estudiante propia" on public.final_evaluations
  for select using (
    exists (select 1 from public.submissions s
            where s.id = final_evaluations.submission_id and s.student_id = auth.uid())
  );
create policy "evaluacion final: docentes leen" on public.final_evaluations
  for select using (public.is_admin() or public.is_teacher_of_submission(submission_id));

-- ------------------------------------------------------------------
-- LLM, NOTIFICACIONES, AUDITORÍA, EXPORTACIONES, PDF, CONFIG, LÍMITES
-- ------------------------------------------------------------------
create policy "llm logs: admin" on public.llm_usage_logs
  for select using (public.is_admin());
-- Escritura de logs: solo service_role.

create policy "notificaciones: propias" on public.notifications
  for select using (user_id = auth.uid());
create policy "notificaciones: marcar leida" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Creación de notificaciones: solo service_role.

create policy "auditoria: admin lee" on public.audit_logs
  for select using (public.is_admin());
-- Escritura de auditoría: solo service_role.

create policy "exportaciones: propias o admin" on public.exports
  for select using (public.is_admin() or requested_by = auth.uid());
create policy "exportaciones: crear (docentes)" on public.exports
  for insert with check (
    (public.is_admin() or public.is_teacher()) and requested_by = auth.uid()
  );

-- PDF: SOLO profesor (de sus cursos) y admin. El estudiante no tiene política.
create policy "pdf: admin" on public.pdf_reports
  for select using (public.is_admin());
create policy "pdf: profesor de la entrega" on public.pdf_reports
  for select using (public.is_teacher_of_submission(submission_id));
-- Generación (insert): solo service_role tras validar rol en servidor.

create policy "config: admin" on public.system_settings
  for all using (public.is_admin()) with check (public.is_admin());

create policy "limites: admin gestiona" on public.consumption_limits
  for all using (public.is_admin()) with check (public.is_admin());
create policy "limites: profesor lee" on public.consumption_limits
  for select using (public.is_teacher());

-- ------------------------------------------------------------------
-- STORAGE: bucket privado para PDFs
-- ------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('pdf-reports', 'pdf-reports', false)
on conflict (id) do nothing;

create policy "pdf storage: leer (admin)" on storage.objects
  for select using (bucket_id = 'pdf-reports' and public.is_admin());
create policy "pdf storage: leer (profesor)" on storage.objects
  for select using (bucket_id = 'pdf-reports' and public.is_teacher());
-- La escritura en el bucket la hace el servidor con service_role.
-- Las descargas de profesor se sirven mediante URLs firmadas generadas en
-- servidor SOLO tras verificar is_teacher_of_submission().
