# Pruebas manuales del MVP — Aula Clínica · ProfundaMente IA

Lista de verificación para validar el MVP contra los criterios de aceptación
(sección 30) y las reglas de negocio críticas (sección 29). Requiere el seed
demo cargado y `GEMINI_API_KEY` configurada para las pruebas de IA.

Usuarios demo (contraseña `Demo1234!`):
- `admin@demo.aulaclinica.edu` — Administrador
- `profesor@demo.aulaclinica.edu` — Profesor (Semiología y Medicina Interna demo)
- `estudiante1@demo.aulaclinica.edu` / `estudiante2@demo.aulaclinica.edu` — Grupo 2026-1

---

## 1. Autenticación y acceso por rol (CA-1, CA-21)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 1.1 | Login con cada usuario demo | Cada rol llega a su dashboard con sidebar propio |
| 1.2 | Como estudiante, abrir `/admin` | Redirige a `/acceso-denegado?motivo=rol` |
| 1.3 | Sin sesión, abrir `/profesor` | Redirige a `/login?next=/profesor` |
| 1.4 | `update profiles set status='inactivo' where email='estudiante1@…'` y volver a entrar | Pantalla de usuario inactivo; no accede |
| 1.5 | Recuperar contraseña → enlace → `/restablecer` → nueva contraseña | Entra al panel del rol |

## 2. Administración (CA-2, CA-3, CA-4)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 2.1 | Crear usuario profesor con cursos asignados | Aparece en la lista; puede iniciar sesión |
| 2.2 | Inactivar un usuario desde la lista | Su acceso queda bloqueado; el admin no puede inactivarse a sí mismo |
| 2.3 | Crear institución → programa → curso → grupo | La jerarquía se respeta en cada select |
| 2.4 | Asignar profesor↔curso | El profesor recibe notificación "curso_asignado" |
| 2.5 | Editar una rúbrica global (descriptores, dimensiones, pesos, orden) | "Rúbrica guardada"; persiste |
| 2.6 | Configurar clave Gemini y parámetros | Estado "Configurada"; la clave nunca se muestra de vuelta |
| 2.7 | Crear límite de consumo por usuario/curso/actividad | Aparece en la tabla; activar/desactivar/eliminar funciona |

## 3. Illness scripts y casos (CA-5, CA-6, CA-7)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 3.1 | Crear illness script con el asistente de 15 pasos | Guarda borrador en cualquier paso |
| 3.2 | Intentar publicar incompleto | Falla con mensaje de campos faltantes |
| 3.3 | Completar y publicar | Estado "Publicado v1", visible para todos los profesores |
| 3.4 | Editar script publicado | Se crea v2 en borrador; v1 intacta (regla 29.11) |
| 3.5 | Crear caso con el asistente de 19 pasos | Advertencia de ficción; 15 etapas autogeneradas |
| 3.6 | Editar etapas (instrucción, info revelada, esperada, criterios, peso, dimensiones) | Guarda; etapas 1 y 15 son informativas |
| 3.7 | Duplicar un caso | Copia "(copia)" en borrador con etapas y dimensiones |
| 3.8 | Crear actividad: elegir curso filtra grupos y casos por nivel | Pesos sembrados iguales; queda en borrador |
| 3.9 | Abrir la actividad | Estudiantes del grupo notificados; auditoría registra |

## 4. Flujo del estudiante (CA-8, CA-11, CA-12)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 4.1 | Estudiante ve el caso en "Actividades pendientes" y entra | Pantalla de dos paneles con progreso |
| 4.2 | Etapa 1 informativa → "Continuar" | Avanza a la etapa 2 sin pedir respuesta |
| 4.3 | Escribir en una etapa y recargar | El borrador se conserva (regla 29.2) |
| 4.4 | "Enviar etapa" | Respuesta bloqueada; se evalúa; la siguiente se habilita al terminar (regla 29.4) |
| 4.5 | Llegar a la etapa 7 | Recién ahí aparecen información adicional y paraclínicos (regla 29.8) |
| 4.6 | Reintentar el mismo caso | Reusa la entrega (intento único, regla 29.1) |

## 5. Evaluación con IA (CA-9, CA-10, CA-13, CA-16)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 5.1 | Enviar una etapa con respuesta | Pasa a "Evaluada"; retroalimentación inmediata por dimensión |
| 5.2 | Evaluar la etapa 4 | No penaliza por datos no revelados (paraclínicos de la etapa 7) |
| 5.3 | Evaluar la etapa 14 | Se genera evaluación consolidada; caso "Evaluada" |
| 5.4 | Sin clave o JSON inválido | Respuesta "Pendiente de evaluación", sin perder texto (regla 29.5) |
| 5.5 | Límite de 0 llamadas por usuario | Envío bloqueado; "bloqueada_por_limite" en logs; profesores notificados |
| 5.6 | Respuesta con riesgo clínico | Bandera de seguridad al estudiante y notificación a profesores |

## 6. Resultados, exportación y PDF (CA-14, CA-15, CA-18, CA-19, CA-20)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 6.1 | `/profesor/actividades/[id]/resultados` | Resumen, tabla por estudiante, radar y tabla por dimensión |
| 6.2 | Revisión individual | Evaluación final + respuestas + retroalimentación por etapa |
| 6.3 | "Descargar PDF" (profesor/admin) | Informe individual servido por URL firmada |
| 6.4 | Exportar CSV/Excel/JSON | Descarga; fila en `exports` y en auditoría |
| 6.5 | Admin exporta datos anonimizados | Sin nombre/correo/código; ID por hash (regla 29.16) |
| 6.6 | Profesor invoca endpoint anonimizado | 403 (solo admin) |

## 7. Seguridad y RLS (CA-22) — verificación con la anon key

Estas pruebas se hacen idealmente con dos sesiones distintas o con consultas
directas usando la anon key de cada rol.

| # | Prueba | Resultado esperado |
|---|--------|--------------------|
| 7.1 | Estudiante consulta `illness_scripts` | 0 filas (no tiene política de lectura) |
| 7.2 | Estudiante consulta `clinical_case_versions` | 0 filas (columnas "solución" ocultas) |
| 7.3 | Estudiante consulta `case_stages` de una etapa futura | Solo ve hasta su `current_stage_order` |
| 7.4 | Estudiante intenta `update submissions set current_stage_order=15` | Rechazado (sin política de UPDATE) |
| 7.5 | Estudiante intenta cambiar `stage_responses.status` a 'enviada' | Rechazado (`with check status='borrador'`) |
| 7.6 | Estudiante A consulta `stage_responses` de estudiante B | 0 filas |
| 7.7 | Estudiante consulta `pdf_reports` | 0 filas (sin política) |
| 7.8 | Profesor consulta entregas de un curso ajeno | 0 filas |
| 7.9 | Profesor consulta `audit_logs` o `llm_usage_logs` | 0 filas (solo admin) |

## 8. Auditoría y notificaciones (CA-17)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 8.1 | `/admin/auditoria` tras varias acciones | Registra login, usuarios, scripts, casos, actividades, evaluaciones, exportaciones, PDF, config |
| 8.2 | `/admin/configuracion/consumo` | Llamadas con modelo, tokens, costo, reintentos, estado — sin prompt |
| 8.3 | Campana de notificaciones | Muestra los eventos; "Marcar leídas" funciona; el contador baja |

## 9. Datos demo (CA-23)

| # | Paso | Resultado esperado |
|---|------|--------------------|
| 9.1 | Revisar listados | Institución, programa, 2 cursos, profesor, 2 estudiantes, 1 script, 2 casos, 1 actividad — todo con badge "DEMO" |
| 9.2 | Abrir un caso demo | Marcado como ficticio |
