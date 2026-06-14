# Aula Clínica · ProfundaMente IA

Plataforma educativa de razonamiento clínico basada en *illness scripts*.
Los profesores crean illness scripts y casos clínicos estructurados; los
estudiantes resuelven los casos paso a paso con revelación progresiva de
información; un LLM (Gemini) evalúa automáticamente cada etapa con una rúbrica
por dimensiones y genera una evaluación consolidada al final.

**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui ·
Lucide · Supabase (Auth, PostgreSQL, RLS, Storage) · Gemini · @react-pdf/renderer
· Zod · React Hook Form. Preparado para **Vercel + Supabase**.

---

## 1. Requisitos

- Node.js 20+
- Una cuenta de Supabase (proyecto nuevo)
- Una clave de API de Gemini (Google AI Studio)

## 2. Instalación local

```bash
npm install
cp .env.example .env.local   # completar valores (ver §5)
npm run dev                  # http://localhost:3000
```

## 3. Configuración de Supabase

1. Crea un proyecto en supabase.com.
2. Aplica las migraciones en orden (SQL Editor o CLI):
   ```bash
   supabase link --project-ref TU_REF
   supabase db push   # aplica supabase/migrations/00001 → 00003
   ```
   Orden: `00001_schema.sql` (enums, 29 tablas, índices, triggers, funciones,
   vista anonimizada) → `00002_rls.sql` (funciones de seguridad + políticas +
   bucket `pdf-reports`) → `00003_seed_rubrics.sql` (rúbricas semilla y ajustes).
3. **Datos demo (desarrollo/pruebas):** ejecuta `supabase/seed_demo.sql`. Crea
   los usuarios demo con contraseña `Demo1234!`.
4. **Tipos TypeScript:** `npm run types:db` regenera `src/types/database.types.ts`.
5. **Plantilla de correo de recuperación** (Authentication → Email Templates →
   Reset password):
   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/restablecer
   ```
   Y en *Authentication → URL Configuration* registra tu Site URL y Redirect URLs
   (local y producción).

### Usuario administrador en producción

No uses el seed demo en producción. Crea el usuario en *Authentication → Users →
Add user* y luego:

```sql
insert into public.profiles (id, full_name, email, role, status)
values ('UUID_DEL_USUARIO', 'Nombre Apellido', 'correo@institucion.edu', 'admin', 'activo');
```

## 4. Configuración de Gemini

1. Genera una clave en Google AI Studio.
2. Defínela como `GEMINI_API_KEY` (sin prefijo `NEXT_PUBLIC_`) en `.env.local` y
   en Vercel. Alternativamente, el administrador puede guardarla en
   `/admin/configuracion` (la variable de entorno tiene prioridad).
3. El modelo se fija en `GEMINI_MODEL` (no hay selector en la UI). Cada
   evaluación registra el modelo usado, tokens, costo estimado, errores y
   reintentos en `llm_usage_logs`. **El prompt completo nunca se almacena**;
   solo su versión (`PROMPT_VERSION` en `src/lib/gemini/client.ts`).

## 5. Variables de entorno

Ver `.env.example`. Resumen:

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente (sujeto a RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor; omite RLS tras validar permisos |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Evaluación automática |
| `NEXT_PUBLIC_APP_URL` | Enlaces de correo y redirecciones |
| `CRON_SECRET` | Protege `/api/cron/cerrar-actividades` |
| `ANONYMIZATION_SALT` | Sal del hash de IDs en la exportación de investigación |

## 6. Despliegue en Vercel

1. Importa el repositorio en Vercel.
2. Configura todas las variables de entorno.
3. El cron de apertura/cierre de actividades ya está en `vercel.json`
   (`/api/cron/cerrar-actividades` cada 10 minutos). El endpoint valida
   `Authorization: Bearer ${CRON_SECRET}`.

## 7. Roles demo

| Rol | Correo | Puede |
|---|---|---|
| Administrador | `admin@demo.aulaclinica.edu` | Usuarios, estructura académica, asignaciones, rúbricas globales, configuración de Gemini y límites, auditoría, registros de LLM, exportaciones (incl. anonimizadas), PDF |
| Profesor | `profesor@demo.aulaclinica.edu` | Sus cursos, biblioteca de illness scripts (compartida), casos con asistente y versionado, actividades, resultados por estudiante y dimensión, alertas de seguridad, exportaciones y PDF de sus cursos |
| Estudiante | `estudiante1@…`, `estudiante2@…` | Sus cursos, actividades, resolución por etapas con borradores, retroalimentación inmediata, resultado final e historial (sin PDF) |

Contraseña de todos: `Demo1234!`.

## 8. Arquitectura de seguridad (tres barreras)

1. **Middleware** (`src/middleware.ts`): exige sesión en rutas protegidas.
2. **Server-side** (`requireRole` + validación Zod en cada Server Action/endpoint):
   revalida rol, estado activo y pertenencia (curso/grupo/entrega).
3. **RLS** (`supabase/migrations/00002_rls.sql`): políticas en todas las tablas.
   Puntos clave:
   - El estudiante no lee `illness_scripts` ni las columnas «solución» de los
     casos; solo ve `case_stages` hasta su etapa actual.
   - El avance de etapa y los cambios de estado de respuestas/entregas son
     exclusivos del servidor (service_role); el estudiante solo crea/mantiene
     borradores.
   - El PDF solo es accesible a profesor del curso y administrador.
   - La vista anonimizada y la escritura de evaluaciones/logs/notificaciones
     son exclusivas del servidor.

## 9. Entregables

| # | Entregable | Ubicación |
|---|---|---|
| 1 | Código completo | `src/`, `middleware.ts`, configs raíz |
| 2 | `.env.example` | raíz |
| 3 | Migraciones SQL | `supabase/migrations/` |
| 4 | Seed demo | `supabase/seed_demo.sql` |
| 5 | README de instalación | este archivo |
| 6 | Despliegue en Vercel | §6 |
| 7 | Guía de Supabase | §3 |
| 8 | Guía de Gemini | §4 |
| 9 | Roles demo | §7 |
| 10 | Pruebas manuales del MVP | `docs/03-pruebas-manuales-mvp.md` |

Documentación adicional: `docs/01-estructura-y-dependencias.md`,
`docs/02-plan-de-implementacion.md`.

## 10. Nota sobre los casos clínicos

Todos los casos son ficticios. El editor muestra siempre la advertencia:
*«Los casos deben ser ficticios y no deben contener datos identificables de
pacientes reales.»*

## 11. Estado del proyecto por fases

Implementadas las 9 fases del plan (`docs/02-plan-de-implementacion.md`):
base del proyecto, base de datos + RLS + seed, autenticación y roles,
administración, docencia (scripts/casos/actividades con versionado), flujo del
estudiante, motor de evaluación Gemini, resultados/exportaciones/PDF, y
auditoría + notificaciones + documentación de pruebas.

> Validación pendiente en tu entorno: `npm install && npm run build` y una
> evaluación real contra Gemini. El código no se ejecutó en un entorno con red
> durante su generación; las pruebas manuales del MVP (`docs/03`) cubren la
> verificación funcional completa.
