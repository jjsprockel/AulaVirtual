# Plan de implementación por commits

Cada commit deja la aplicación en estado funcional y verificable. Los criterios de aceptación (sección 30 de la especificación) se marcan como CA-n.

## Fase 1 — Base del proyecto
- **c01** `chore: scaffold Next.js + TS + Tailwind + shadcn/ui` — `create-next-app`, config `tsconfig` estricto, instalación de componentes shadcn listados en docs/01.
- **c02** `feat: clientes Supabase (browser/server/admin) y middleware de sesión` — `src/lib/supabase/*`, `middleware.ts` con refresh de cookies.
- **c03** `feat: layouts base, sidebar por rol, config de navegación y tema` — `src/components/layout/*`, `src/config/nav.ts`, página landing.

## Fase 2 — Base de datos
- **c04** `feat(db): migración 00001 esquema completo` — aplicar con `supabase db push`.
- **c05** `feat(db): migración 00002 RLS` + **c06** `feat(db): migración 00003 rúbricas semilla`.
- **c07** `feat(db): seed demo + tipos generados` — `supabase gen types typescript` → `src/types/database.types.ts`. ✅ CA-23.

## Fase 3 — Autenticación y roles
- **c08** `feat(auth): login, recuperar contraseña, restablecer` — formularios RHF+Zod en español.
- **c09** `feat(auth): protección de rutas por rol y estado` — middleware verifica sesión; layout de cada route group verifica `role` y `status='activo'` server-side; pantalla de acceso denegado/usuario inactivo. ✅ CA-1, CA-21.

## Fase 4 — Administración
- **c10** `feat(admin): CRUD usuarios` — alta vía Admin API (`auth.admin.createUser`) + perfil; activar/inactivar. ✅ CA-2 (parcial).
- **c11** `feat(admin): instituciones, programas, cursos, grupos` ✅ CA-2.
- **c12** `feat(admin): asignación profesores↔cursos y estudiantes↔grupos`.
- **c13** `feat(admin): editor de rúbricas globales` ✅ CA-3.
- **c14** `feat(admin): configuración del sistema, Gemini y límites de consumo` ✅ CA-4.

## Fase 5 — Profesor
- **c15** `feat(prof): biblioteca de illness scripts con filtros y badges de estado`.
- **c16** `feat(prof): asistente de illness script (15 pasos)` — guardado de borrador por paso; publicar exige todos los campos (Zod). ✅ CA-5.
- **c17** `feat(prof): versionado de scripts` — editar publicado ⇒ nueva fila en `illness_script_versions`.
- **c18** `feat(prof): biblioteca de casos + duplicar caso`.
- **c19** `feat(prof): asistente de caso (19 pasos) con advertencia de ficción y vista previa estudiante` ✅ CA-6.
- **c20** `feat(prof): editor de etapas fijas` — 15 etapas autogeneradas desde `src/config/stages.ts`, adaptación semiología en etapa 12, criterios y dimensiones por etapa.
- **c21** `feat(prof): actividades` — crear, asignar casos (versiones) y grupos, fechas, tiempo límite, pesos, visibilidad; estados y cierre manual. ✅ CA-7.
- **c22** `feat(cron): apertura/cierre automático` — `/api/cron/cerrar-actividades` + `vercel.json` con schedule; notificación "próxima a cerrar".

## Fase 6 — Estudiante
- **c23** `feat(est): dashboard, cursos, actividades pendientes/completadas`.
- **c24** `feat(est): pantalla de resolución de dos paneles` — panel izquierdo info revelada acumulada, panel derecho respuesta, barra de progreso por etapas.
- **c25** `feat(est): borradores con autosave` — guarda `draft_text` con debounce; se conserva ante desconexión. ✅ CA-12.
- **c26** `feat(est): envío y bloqueo de etapa + autoenvío por tiempo` ✅ CA-8, CA-11.

## Fase 7 — IA (Gemini)
- **c27** `feat(ia): cliente Gemini + prompts versionados en código` — `buildStageEvaluationPrompt` (incluye solo información revelada hasta la etapa, respuesta esperada, illness script, rúbrica, nivel, criterios del profesor, respuestas previas; regla crítica: no exigir datos no revelados), `buildFinalEvaluationPrompt`, `PROMPT_VERSION`.
- **c28** `feat(ia): validateEvaluationJson` — esquemas Zod de las salidas obligatorias (secciones 15 y 16), reparación de JSON, reintentos.
- **c29** `feat(ia): evaluateStage end-to-end` — checkConsumptionLimits → llamada → validación → persistir `stage_evaluations` → logLLMUsage → habilitar etapa siguiente; fallo ⇒ `pendiente_evaluacion` sin perder la respuesta. ✅ CA-9, CA-10.
- **c30** `feat(ia): generateFinalEvaluation` — cálculo ponderado por pesos de actividad (`weightedFinalScore`), persistencia y resultado inmediato al estudiante. ✅ CA-13.
- **c31** `feat(ia): reintento de pendientes` — endpoint + botón profesor/admin; notificación `evaluacion_pendiente`.
- **c32** `feat(ia): banderas de seguridad clínica y alertas de bajo desempeño` — notificaciones al profesor. ✅ CA-16.

## Fase 8 — Resultados
- **c33** `feat(res): seguimiento de actividad y resultados por estudiante` ✅ CA-14.
- **c34** `feat(res): resultados por dimensión (tabla + radar) y revisión individual` ✅ CA-15.
- **c35** `feat(res): historial del estudiante y pantalla de resultado final`.
- **c36** `feat(export): CSV/Excel/JSON` — calificaciones, dimensiones, respuestas, retroalimentación, actividades, estadísticas. ✅ CA-18.
- **c37** `feat(export): datos anonimizados` — desde `v_anonymized_research_data`, sin identificadores directos. ✅ CA-20.
- **c38** `feat(pdf): informe individual` — `@react-pdf/renderer` en servidor, subida a bucket `pdf-reports`, URL firmada solo para profesor/admin. ✅ CA-19.

## Fase 9 — Auditoría, notificaciones y pruebas
- **c39** `feat: auditoría transversal` — `lib/audit.ts` invocado desde todas las actions sensibles ✅ CA-17.
- **c40** `feat: centro de notificaciones` — campana en topbar, marcar leídas, los 7 eventos mínimos.
- **c41** `test: permisos y RLS` — suite que verifica con clientes anon de cada rol los accesos prohibidos (estudiante→script, estudiante→PDF, etapa no desbloqueada, respuestas ajenas). ✅ CA-22.
- **c42** `test: flujo completo + correcciones` — pruebas manuales del MVP documentadas en docs/pruebas-manuales.md.
- **c43** `docs: README final` — instalación, despliegue Vercel, guía Supabase, guía Gemini, roles demo, lista de pruebas.
