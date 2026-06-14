-- ============================================================================
-- Aula Clínica - ProfundaMente IA
-- Seed DEMO (sección 26). Todos los registros marcados is_demo = true y con
-- prefijo "DEMO". Todos los casos son FICTICIOS.
--
-- ADVERTENCIA: este seed crea usuarios directamente en auth.users con
-- contraseña 'Demo1234!'. Es válido para entorno LOCAL o de pruebas.
-- En PRODUCCIÓN: crea los usuarios desde el panel de Supabase (Authentication
-- → Add user) o con la Admin API, y ejecuta solo la sección B en adelante
-- ajustando los UUID a los reales.
-- ============================================================================

-- ----------------------------------------------------------------
-- A. Usuarios de autenticación (solo local/desarrollo)
-- ----------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'admin@demo.aulaclinica.edu',
   crypt('Demo1234!', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"DEMO Administrador"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'profesor@demo.aulaclinica.edu',
   crypt('Demo1234!', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"DEMO Profesor Pérez"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000003',
   'authenticated', 'authenticated', 'estudiante1@demo.aulaclinica.edu',
   crypt('Demo1234!', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"DEMO Estudiante Uno"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000004',
   'authenticated', 'authenticated', 'estudiante2@demo.aulaclinica.edu',
   crypt('Demo1234!', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"DEMO Estudiante Dos"}', now(), now())
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@demo.aulaclinica.edu'
on conflict do nothing;

-- ----------------------------------------------------------------
-- B. Perfiles
-- ----------------------------------------------------------------
insert into public.profiles (id, full_name, email, role, institutional_code, status, is_demo) values
  ('d0000000-0000-4000-8000-000000000001', 'DEMO Administrador', 'admin@demo.aulaclinica.edu', 'admin', 'DEMO-ADM-001', 'activo', true),
  ('d0000000-0000-4000-8000-000000000002', 'DEMO Profesor Pérez', 'profesor@demo.aulaclinica.edu', 'profesor', 'DEMO-PRF-001', 'activo', true),
  ('d0000000-0000-4000-8000-000000000003', 'DEMO Estudiante Uno', 'estudiante1@demo.aulaclinica.edu', 'estudiante', 'DEMO-EST-001', 'activo', true),
  ('d0000000-0000-4000-8000-000000000004', 'DEMO Estudiante Dos', 'estudiante2@demo.aulaclinica.edu', 'estudiante', 'DEMO-EST-002', 'activo', true)
on conflict (id) do nothing;

-- ----------------------------------------------------------------
-- C. Estructura académica
-- ----------------------------------------------------------------
insert into public.institutions (id, name, short_name, is_demo, created_by) values
  ('e0000000-0000-4000-8000-000000000001', 'DEMO Fundación Universitaria de Ciencias de la Salud', 'DEMO FUCS', true, 'd0000000-0000-4000-8000-000000000001');

insert into public.programs (id, institution_id, name, is_demo, created_by) values
  ('e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'DEMO Medicina', true, 'd0000000-0000-4000-8000-000000000001');

insert into public.courses (id, program_id, name, formation_level, is_demo, created_by) values
  ('e0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000002', 'DEMO Semiología', 'semiologia', true, 'd0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002', 'DEMO Medicina Interna', 'medicina_interna', true, 'd0000000-0000-4000-8000-000000000001');

insert into public.groups (id, course_id, name, is_demo, created_by) values
  ('e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000003', 'DEMO Grupo 2026-1', true, 'd0000000-0000-4000-8000-000000000001');

insert into public.course_teachers (course_id, teacher_id, created_by) values
  ('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001');

insert into public.group_students (group_id, student_id, created_by) values
  ('e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001');

-- ----------------------------------------------------------------
-- D. Illness script demo: Insuficiencia cardiaca (publicado, v1)
-- ----------------------------------------------------------------
insert into public.illness_scripts (id, status, current_version, is_demo, created_by) values
  ('f0000000-0000-4000-8000-000000000001', 'publicado', 1, true, 'd0000000-0000-4000-8000-000000000002');

insert into public.illness_script_versions (
  id, illness_script_id, version, name, formation_level, teaching_objective,
  clinical_context, predisposing_factors, pathophysiology, frequent_manifestations,
  key_semiologic_findings, discriminating_findings, probability_reducing_findings,
  priority_differentials, model_problem_representation, frequent_cognitive_errors,
  guiding_questions, is_published, created_by
) values (
  'f0000000-0000-4000-8000-000000000002',
  'f0000000-0000-4000-8000-000000000001', 1,
  'DEMO Insuficiencia cardiaca', 'semiologia',
  'Reconocer el patrón clínico de la insuficiencia cardiaca y diferenciarla de otras causas de disnea mediante historia y examen físico dirigidos.',
  'Adulto mayor con disnea progresiva de esfuerzo, ortopnea y edema de miembros inferiores; antecedente de hipertensión o cardiopatía.',
  'Hipertensión arterial, enfermedad coronaria, diabetes mellitus, valvulopatías, edad avanzada, consumo de alcohol.',
  'Disfunción sistólica o diastólica que reduce el gasto cardiaco y eleva presiones de llenado, con congestión pulmonar y sistémica, activación neurohormonal y retención hidrosalina.',
  'Disnea de esfuerzo progresiva, ortopnea, disnea paroxística nocturna, fatiga, edema de miembros inferiores, aumento de peso.',
  'Ingurgitación yugular, reflujo hepatoyugular, crépitos bibasales, tercer ruido (S3), choque de punta desplazado, edema con fóvea.',
  'Ortopnea y disnea paroxística nocturna, ingurgitación yugular, S3, respuesta a diuréticos.',
  'Fiebre, dolor pleurítico, sibilancias predominantes con historia tabáquica prolongada, examen cardiovascular normal.',
  'EPOC exacerbado, neumonía, tromboembolismo pulmonar, síndrome anémico, enfermedad renal con sobrecarga hídrica.',
  'Adulto mayor hipertenso con disnea progresiva de esfuerzo, ortopnea y signos de congestión sistémica y pulmonar: síndrome de falla cardiaca congestiva.',
  'Cierre prematuro ante el antecedente respiratorio, anclaje en el primer diagnóstico, sesgo de disponibilidad por casos recientes de neumonía.',
  '¿Qué hallazgos del examen físico discriminan mejor entre causa cardiaca y pulmonar de disnea? ¿Qué dato de la historia tiene mayor valor para ortopnea verdadera?',
  true, 'd0000000-0000-4000-8000-000000000002'
);

-- ----------------------------------------------------------------
-- E. Casos clínicos demo (FICTICIOS) con 15 etapas fijas cada uno
-- ----------------------------------------------------------------
insert into public.clinical_cases (id, illness_script_id, status, current_version, is_demo, created_by) values
  ('f0000000-0000-4000-8000-000000000011', 'f0000000-0000-4000-8000-000000000001', 'publicado', 1, true, 'd0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000021', 'f0000000-0000-4000-8000-000000000001', 'publicado', 1, true, 'd0000000-0000-4000-8000-000000000002');

insert into public.clinical_case_versions (
  id, clinical_case_id, illness_script_version_id, version, title, difficulty, case_type,
  chief_complaint, present_illness, relevant_history, medications, vital_signs,
  initial_physical_exam, progressive_information, available_paraclinics,
  expected_main_diagnosis, expected_differentials, expected_discriminating_findings,
  expected_cognitive_biases, teacher_model_feedback, is_published, fictional_confirmed, created_by
) values
(
  'f0000000-0000-4000-8000-000000000012',
  'f0000000-0000-4000-8000-000000000011',
  'f0000000-0000-4000-8000-000000000002', 1,
  'DEMO Caso 1 – Disnea progresiva en adulto mayor (FICTICIO)', 'basico', 'prototipico',
  '"Me ahogo cuando camino y ya no puedo dormir acostado."',
  'Paciente ficticio de 68 años con disnea de esfuerzo progresiva de 3 semanas, ahora con ortopnea de dos almohadas y episodios nocturnos de ahogo. Niega fiebre y dolor torácico.',
  'Hipertensión arterial de 15 años de evolución con mala adherencia. No tabaquismo.',
  'Losartán 50 mg/día (toma irregular).',
  '{"fc": 96, "fr": 22, "ta": "150/95", "temp": 36.7, "sato2": 91}',
  'Paciente alerta, taquipneico en reposo leve. Ingurgitación yugular a 45°. Crépitos bibasales. Ruidos cardiacos rítmicos con S3. Edema grado II con fóvea en miembros inferiores.',
  '[{"orden":1,"titulo":"Interrogatorio dirigido","contenido":"Refiere aumento de 3 kg en dos semanas y disminución del volumen urinario. Niega expectoración purulenta."},
    {"orden":2,"titulo":"Examen físico complementario","contenido":"Reflujo hepatoyugular positivo. Choque de punta desplazado a sexto espacio intercostal, línea axilar anterior."}]',
  '[{"nombre":"Radiografía de tórax","resultado":"Cardiomegalia, redistribución de flujo vascular, líneas B de Kerley.","disponible_en_etapa":7},
    {"nombre":"Electrocardiograma","resultado":"Ritmo sinusal, hipertrofia ventricular izquierda.","disponible_en_etapa":7}]',
  'Síndrome de insuficiencia cardiaca congestiva, probablemente de origen hipertensivo.',
  'EPOC exacerbado, neumonía adquirida en la comunidad, tromboembolismo pulmonar, síndrome anémico.',
  'Ortopnea verdadera, ingurgitación yugular, S3, edema bilateral con fóvea, ganancia de peso.',
  'Anclaje y cierre prematuro si se sobrevalora la edad como explicación de la disnea.',
  'La clave del caso es integrar congestión pulmonar y sistémica con el antecedente hipertensivo mal controlado; el S3 y la ingurgitación yugular son los discriminantes centrales.',
  true, true, 'd0000000-0000-4000-8000-000000000002'
),
(
  'f0000000-0000-4000-8000-000000000022',
  'f0000000-0000-4000-8000-000000000021',
  'f0000000-0000-4000-8000-000000000002', 1,
  'DEMO Caso 2 – Disnea con sibilancias: el distractor respiratorio (FICTICIO)', 'intermedio', 'con_distractores',
  '"Otra vez la bronquitis: me silba el pecho y me ahogo."',
  'Paciente ficticio de 72 años, extabaquista (30 paquetes/año), con disnea de 10 días que él atribuye a "bronquitis". Refiere sibilancias ocasionales, pero al profundizar admite ortopnea y edema vespertino de tobillos.',
  'Hipertensión arterial, "bronquitis crónica" autodeclarada sin espirometría previa, infarto agudo de miocardio hace 4 años.',
  'Enalapril 10 mg cada 12 h, ASA 100 mg/día.',
  '{"fc": 102, "fr": 24, "ta": "138/88", "temp": 36.9, "sato2": 90}',
  'Sibilancias espiratorias escasas y crépitos bibasales. Ingurgitación yugular presente. Edema grado I bilateral. No fiebre, no cianosis.',
  '[{"orden":1,"titulo":"Interrogatorio dirigido","contenido":"La disnea empeora al acostarse y mejora al sentarse. Sin expectoración purulenta ni fiebre. Suspendió el enalapril hace un mes por tos."},
    {"orden":2,"titulo":"Examen físico complementario","contenido":"Reflujo hepatoyugular positivo. S3 audible en decúbito lateral izquierdo. Espiración no prolongada."}]',
  '[{"nombre":"Radiografía de tórax","resultado":"Índice cardiotorácico aumentado, congestión hiliar bilateral, sin consolidación ni hiperinsuflación.","disponible_en_etapa":7},
    {"nombre":"Electrocardiograma","resultado":"Onda Q en cara anterior (secuela), sin cambios agudos.","disponible_en_etapa":7}]',
  'Insuficiencia cardiaca descompensada en cardiopatía isquémica ("asma cardiaca"), favorecida por suspensión del IECA.',
  'EPOC exacerbado, asma del adulto, neumonía, tromboembolismo pulmonar.',
  'Ortopnea, ingurgitación yugular, S3, ausencia de hiperinsuflación y de espiración prolongada, congestión radiológica.',
  'Anclaje en la etiqueta de "bronquitis", sesgo de disponibilidad por el antecedente tabáquico, cierre prematuro ante las sibilancias.',
  'Caso con distractor respiratorio: las sibilancias ("asma cardiaca") no descartan congestión. El razonamiento correcto exige buscar activamente discriminantes cardiacos antes de aceptar la etiqueta del paciente.',
  true, true, 'd0000000-0000-4000-8000-000000000002'
);

-- ----------------------------------------------------------------
-- F. Etapas fijas (15 por caso) generadas por bloque DO
--    Nivel semiología: la etapa 12 se adapta a "siguiente paso semiológico
--    o diagnóstico inicial" (sin tratamiento).
-- ----------------------------------------------------------------
do $$
declare
  v_case uuid;
  v_keys stage_key[] := array[
    'caso_inicial','identificacion_problema','representacion_inicial','hipotesis_iniciales',
    'datos_favor_contra','hallazgos_discriminantes','informacion_adicional',
    'integracion_fisiopatologica','diferencial_priorizado','diagnostico_mas_probable',
    'diagnostico_peligroso','plan_inicial','reflexion_metacognitiva',
    'pregunta_autoaprendizaje','cierre']::stage_key[];
  v_instructions text[] := array[
    'Lee con atención la presentación inicial del caso. Cuando estés listo, continúa a la primera pregunta.',
    '¿Cuál es el problema clínico principal de este paciente? Justifica tu elección.',
    'Construye una representación inicial del problema en una o dos frases, usando calificadores semánticos (agudo/crónico, progresivo, etc.).',
    'Enumera tus hipótesis diagnósticas iniciales (mínimo tres) ordenadas por plausibilidad.',
    'Para cada hipótesis, señala los datos del caso a favor y en contra.',
    '¿Qué hallazgos de la historia o del examen físico son los más discriminantes entre tus hipótesis? Explica por qué.',
    'Indica qué información adicional solicitarías (interrogatorio, examen físico o paraclínicos disponibles) e interpreta los resultados que se te revelan.',
    'Integra los hallazgos en una explicación fisiopatológica coherente del cuadro.',
    'Presenta tu diagnóstico diferencial priorizado, justificando el orden por probabilidad y gravedad.',
    '¿Cuál es el diagnóstico más probable? Argumenta con los datos del caso.',
    '¿Qué diagnóstico peligroso no debe omitirse en este paciente y cómo lo descartarías?',
    'Indica el siguiente paso semiológico o el diagnóstico inicial que plantearías para confirmar tu hipótesis. (Nivel semiología: no se evalúa tratamiento.)',
    'Reflexiona: ¿qué sesgos cognitivos pudieron influir en tu razonamiento durante este caso?',
    'Formula una pregunta de autoaprendizaje derivada de este caso (qué necesitas estudiar y por qué).',
    'Fin del caso. Revisa tu retroalimentación final consolidada.'
  ];
begin
  foreach v_case in array array[
    'f0000000-0000-4000-8000-000000000012'::uuid,
    'f0000000-0000-4000-8000-000000000022'::uuid
  ] loop
    for i in 1..15 loop
      insert into public.case_stages (
        case_version_id, stage_key, stage_order, instruction,
        revealed_information, requires_response, weight
      ) values (
        v_case, v_keys[i], i, v_instructions[i],
        case i
          when 1 then 'Se revela: motivo de consulta, enfermedad actual, antecedentes, medicamentos, signos vitales y examen físico inicial.'
          when 7 then 'Se revela: información adicional progresiva y paraclínicos disponibles del caso.'
          else null
        end,
        i not in (1, 15),
        case when i in (1, 15) then 0 else 1 end
      );
    end loop;
  end loop;
end $$;

-- Vincular dimensiones de la rúbrica de semiología a las etapas que evalúan
do $$
declare
  v_dim record;
  v_stage record;
  v_map jsonb := '{
    "identificacion_problema": ["identificacion_problema"],
    "representacion_inicial": ["representacion_problema"],
    "hipotesis_iniciales": ["diferencial_inicial"],
    "datos_favor_contra": ["diferencial_inicial", "hallazgos_semiologicos"],
    "hallazgos_discriminantes": ["hallazgos_discriminantes"],
    "informacion_adicional": ["historia_dirigida", "examen_fisico_dirigido"],
    "integracion_fisiopatologica": ["integracion_fisiopatologica"],
    "diferencial_priorizado": ["diferencial_inicial"],
    "diagnostico_mas_probable": ["diferencial_inicial", "hallazgos_discriminantes"],
    "diagnostico_peligroso": ["diferencial_inicial"],
    "plan_inicial": ["examen_fisico_dirigido", "historia_dirigida"],
    "reflexion_metacognitiva": ["metacognicion"],
    "pregunta_autoaprendizaje": ["metacognicion"]
  }'::jsonb;
  v_codes jsonb;
  v_code text;
begin
  for v_stage in
    select cs.id, cs.stage_key::text as skey
    from public.case_stages cs
    where cs.case_version_id in (
      'f0000000-0000-4000-8000-000000000012', 'f0000000-0000-4000-8000-000000000022')
  loop
    v_codes := v_map -> v_stage.skey;
    if v_codes is not null then
      for v_code in select jsonb_array_elements_text(v_codes) loop
        insert into public.case_stage_dimensions (case_stage_id, dimension_id)
        select v_stage.id, rd.id
        from public.rubric_dimensions rd
        where rd.rubric_template_id = 'a0000000-0000-4000-8000-000000000002'
          and rd.code = v_code
        on conflict do nothing;
      end loop;
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------
-- G. Actividad demo abierta, asignada al grupo, con ambos casos
-- ----------------------------------------------------------------
insert into public.activities (
  id, course_id, name, description, rubric_template_id,
  opens_at, closes_at, time_limit_minutes, allow_late_submissions,
  results_visibility, status, is_demo, created_by
) values (
  'f0000000-0000-4000-8000-000000000031',
  'e0000000-0000-4000-8000-000000000003',
  'DEMO Actividad: Abordaje de la disnea',
  'Resolución progresiva de dos casos ficticios de disnea con evaluación formativa automática.',
  'a0000000-0000-4000-8000-000000000002',
  now() - interval '1 day', now() + interval '30 days',
  60, false, 'inmediata', 'abierta', true,
  'd0000000-0000-4000-8000-000000000002'
);

insert into public.activity_cases (activity_id, case_version_id, case_order) values
  ('f0000000-0000-4000-8000-000000000031', 'f0000000-0000-4000-8000-000000000012', 1),
  ('f0000000-0000-4000-8000-000000000031', 'f0000000-0000-4000-8000-000000000022', 2);

insert into public.activity_groups (activity_id, group_id) values
  ('f0000000-0000-4000-8000-000000000031', 'e0000000-0000-4000-8000-000000000005');

-- Pesos iniciales: todas las dimensiones de la rúbrica de semiología con peso 1
insert into public.activity_rubric_weights (activity_id, dimension_id, weight)
select 'f0000000-0000-4000-8000-000000000031', rd.id, 1
from public.rubric_dimensions rd
where rd.rubric_template_id = 'a0000000-0000-4000-8000-000000000002';

-- Notificación inicial a los estudiantes demo
insert into public.notifications (user_id, type, title, body, link_path)
select gs.student_id, 'actividad_asignada',
       'Nueva actividad asignada',
       'Se te asignó la actividad "DEMO Actividad: Abordaje de la disnea".',
       '/estudiante/actividades/f0000000-0000-4000-8000-000000000031'
from public.group_students gs
where gs.group_id = 'e0000000-0000-4000-8000-000000000005';
