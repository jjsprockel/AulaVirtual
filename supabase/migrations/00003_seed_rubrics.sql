-- ============================================================================
-- Aula Clínica - ProfundaMente IA
-- Migración 00003: Rúbricas globales semilla
-- Escala fija de 4 niveles: 1 insuficiente, 2 básico, 3 adecuado, 4 excelente.
-- ============================================================================

-- ------------------------------------------------------------------
-- Rúbrica general (12 dimensiones, sección 13.1)
-- ------------------------------------------------------------------
with t as (
  insert into public.rubric_templates (id, name, formation_level, description)
  values (
    'a0000000-0000-4000-8000-000000000001',
    'Rúbrica general de razonamiento clínico',
    null,
    'Rúbrica base con las 12 dimensiones generales de razonamiento clínico.'
  ) returning id
)
insert into public.rubric_dimensions (rubric_template_id, code, name, description, dimension_order)
select id, d.code, d.name, d.descr, d.ord from t, (values
  ('identificacion_problema', 'Identificación del problema clínico principal',
   'Reconoce y delimita correctamente el problema clínico central del caso.', 1),
  ('representacion_problema', 'Representación del problema',
   'Construye una representación sintética con calificadores semánticos pertinentes.', 2),
  ('hipotesis_diagnosticas', 'Formulación de hipótesis diagnósticas',
   'Plantea hipótesis plausibles, pertinentes y suficientemente amplias.', 3),
  ('justificacion_datos', 'Justificación con datos a favor y en contra',
   'Contrasta cada hipótesis con datos clínicos a favor y en contra.', 4),
  ('hallazgos_discriminantes', 'Reconocimiento de hallazgos discriminantes',
   'Identifica los hallazgos que mejor diferencian entre hipótesis.', 5),
  ('uso_informacion_adicional', 'Uso de información adicional',
   'Solicita e interpreta información adicional de forma dirigida y justificada.', 6),
  ('integracion_fisiopatologica', 'Integración fisiopatológica',
   'Conecta los hallazgos con los mecanismos fisiopatológicos subyacentes.', 7),
  ('priorizacion_diferencial', 'Priorización del diagnóstico diferencial',
   'Ordena los diferenciales por probabilidad y gravedad con criterio clínico.', 8),
  ('diagnostico_peligroso', 'Reconocimiento de diagnósticos peligrosos',
   'Identifica los diagnósticos que no deben omitirse por su riesgo.', 9),
  ('plan_inicial', 'Plan diagnóstico o terapéutico inicial',
   'Propone un plan inicial pertinente, seguro y justificado.', 10),
  ('metacognicion', 'Reflexión metacognitiva y sesgos cognitivos',
   'Reconoce sus propios sesgos y reflexiona sobre su proceso de razonamiento.', 11),
  ('argumentacion', 'Claridad, coherencia y calidad de la argumentación clínica',
   'Comunica con claridad, orden lógico y lenguaje clínico apropiado.', 12)
) as d(code, name, descr, ord);

-- ------------------------------------------------------------------
-- Rúbrica de semiología (sección 13.2)
-- No evalúa plan terapéutico, priorización de manejo, farmacología ni bibliografía.
-- ------------------------------------------------------------------
with t as (
  insert into public.rubric_templates (id, name, formation_level, description)
  values (
    'a0000000-0000-4000-8000-000000000002',
    'Rúbrica de semiología',
    'semiologia',
    'Énfasis en historia clínica dirigida, examen físico, hallazgos semiológicos y discriminantes. No evalúa plan terapéutico, priorización de manejo, conducta farmacológica ni bibliografía.'
  ) returning id
)
insert into public.rubric_dimensions (rubric_template_id, code, name, description, dimension_order)
select id, d.code, d.name, d.descr, d.ord from t, (values
  ('identificacion_problema', 'Identificación del problema',
   'Reconoce el problema clínico principal a partir de los datos disponibles.', 1),
  ('representacion_problema', 'Representación del problema',
   'Sintetiza el caso con calificadores semánticos adecuados al nivel.', 2),
  ('historia_dirigida', 'Historia clínica dirigida',
   'Orienta el interrogatorio hacia los datos relevantes para las hipótesis.', 3),
  ('examen_fisico_dirigido', 'Examen físico dirigido',
   'Selecciona y justifica las maniobras de examen físico pertinentes.', 4),
  ('hallazgos_semiologicos', 'Hallazgos semiológicos',
   'Identifica e interpreta correctamente los hallazgos semiológicos clave.', 5),
  ('hallazgos_discriminantes', 'Hallazgos discriminantes',
   'Reconoce los hallazgos que diferencian entre diagnósticos posibles.', 6),
  ('diferencial_inicial', 'Diagnóstico diferencial inicial',
   'Propone un diferencial inicial razonable y jerarquizado para su nivel.', 7),
  ('integracion_fisiopatologica', 'Integración fisiopatológica básica',
   'Relaciona los hallazgos con mecanismos fisiopatológicos elementales.', 8),
  ('metacognicion', 'Metacognición',
   'Reflexiona sobre su razonamiento y reconoce posibles sesgos.', 9)
) as d(code, name, descr, ord);

-- ------------------------------------------------------------------
-- Rúbrica de medicina interna (sección 13.3)
-- ------------------------------------------------------------------
with t as (
  insert into public.rubric_templates (id, name, formation_level, description)
  values (
    'a0000000-0000-4000-8000-000000000003',
    'Rúbrica de medicina interna',
    'medicina_interna',
    'Énfasis en priorización diagnóstica, pruebas justificadas, diagnóstico peligroso, plan de manejo y seguridad del paciente.'
  ) returning id
)
insert into public.rubric_dimensions (rubric_template_id, code, name, description, dimension_order)
select id, d.code, d.name, d.descr, d.ord from t, (values
  ('identificacion_problema', 'Identificación del problema',
   'Reconoce y delimita el problema clínico central.', 1),
  ('representacion_problema', 'Representación del problema',
   'Construye una representación sintética y precisa del caso.', 2),
  ('hipotesis_diagnosticas', 'Hipótesis diagnósticas',
   'Plantea hipótesis plausibles, completas y pertinentes.', 3),
  ('datos_favor_contra', 'Datos a favor y en contra',
   'Contrasta sistemáticamente cada hipótesis con la evidencia del caso.', 4),
  ('hallazgos_discriminantes', 'Hallazgos discriminantes',
   'Identifica los hallazgos con mayor poder discriminante.', 5),
  ('uso_informacion_adicional', 'Uso de información adicional',
   'Solicita e interpreta paraclínicos y datos adicionales con criterio.', 6),
  ('integracion_fisiopatologica', 'Integración fisiopatológica',
   'Integra los hallazgos en un modelo fisiopatológico coherente.', 7),
  ('priorizacion_diagnostica', 'Priorización diagnóstica',
   'Jerarquiza los diferenciales por probabilidad y gravedad.', 8),
  ('pruebas_justificadas', 'Pruebas diagnósticas justificadas',
   'Selecciona pruebas con justificación de utilidad y rendimiento.', 9),
  ('diagnostico_peligroso', 'Diagnóstico peligroso que no debe omitirse',
   'Identifica y descarta activamente los diagnósticos de alto riesgo.', 10),
  ('plan_inicial_manejo', 'Plan inicial de manejo',
   'Propone un plan inicial de manejo pertinente y seguro.', 11),
  ('priorizacion_clinica', 'Priorización clínica',
   'Ordena las acciones según urgencia y relevancia clínica.', 12),
  ('seguridad_paciente', 'Seguridad del paciente',
   'Evita conductas riesgosas y considera la seguridad en sus decisiones.', 13),
  ('metacognicion', 'Metacognición',
   'Reflexiona sobre sesgos cognitivos y calidad de su razonamiento.', 14)
) as d(code, name, descr, ord);

-- ------------------------------------------------------------------
-- Configuración inicial del sistema
-- ------------------------------------------------------------------
insert into public.system_settings (key, value, description) values
  ('gemini_model', '"gemini-2.0-flash"',
   'Modelo LLM activo. También puede definirse por variable de entorno GEMINI_MODEL; el valor efectivo se registra en cada evaluación.'),
  ('low_performance_threshold', '50',
   'Porcentaje por debajo del cual se genera alerta de bajo desempeño.'),
  ('activity_closing_warning_hours', '24',
   'Horas antes del cierre para notificar "actividad próxima a cerrar".'),
  ('llm_max_retries', '2',
   'Reintentos máximos ante respuesta inválida o error de la API.'),
  ('default_limits', '{"usuario": {"mensual": 300}, "curso": {"mensual": 5000}, "actividad": {"total": 3000}}',
   'Límites de consumo por defecto cuando no existe uno específico.')
on conflict (key) do nothing;

-- Límites de consumo por defecto (scope_id null = aplica como valor por defecto)
insert into public.consumption_limits (scope, scope_id, period, max_calls) values
  ('usuario',   null, 'mensual', 300),
  ('curso',     null, 'mensual', 5000),
  ('actividad', null, 'total',   3000)
on conflict (scope, scope_id, period) do nothing;
