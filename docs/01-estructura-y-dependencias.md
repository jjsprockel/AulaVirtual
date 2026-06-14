# Aula Clínica – ProfundaMente IA
## Estructura del proyecto y dependencias

### 1. Dependencias

#### Producción
| Paquete | Uso |
|---|---|
| `next` (^15) | Framework, App Router |
| `react`, `react-dom` (^19) | UI |
| `typescript` | Tipado |
| `tailwindcss` (^4) | Estilos |
| `@supabase/supabase-js` | Cliente Supabase |
| `@supabase/ssr` | Auth SSR (cookies, middleware) |
| `zod` | Validación de formularios y endpoints |
| `react-hook-form` | Formularios |
| `@hookform/resolvers` | Integración RHF + Zod |
| `lucide-react` | Iconos |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Requeridos por shadcn/ui |
| `@radix-ui/*` | Primitivas instaladas por shadcn/ui |
| `@google/generative-ai` | SDK Gemini |
| `@react-pdf/renderer` | Generación de PDF server-side (sin Chromium, apto Vercel) |
| `@tanstack/react-table` | Tablas limpias de dashboards |
| `date-fns` | Fechas (locale `es`) |
| `exceljs` | Exportación Excel |
| `papaparse` | Exportación CSV |
| `sonner` | Toasts de retroalimentación |
| `recharts` | Gráficas de resultados por dimensión |

#### Desarrollo
`@types/node`, `@types/react`, `@types/react-dom`, `eslint`, `eslint-config-next`, `prettier`, `supabase` (CLI), `vitest` (pruebas de lógica: cálculo ponderado, validación JSON de Gemini).

Componentes shadcn/ui a instalar: `button card input label select textarea badge table tabs dialog alert alert-dialog dropdown-menu form separator skeleton sheet progress tooltip breadcrumb sidebar sonner avatar switch calendar popover`.

### 2. Diseño de carpetas

```
aula-clinica/
├── .env.example
├── middleware.ts                     # Sesión Supabase + protección de rutas por rol
├── supabase/
│   ├── migrations/
│   │   ├── 00001_schema.sql          # Extensiones, enums, tablas, índices, triggers
│   │   ├── 00002_rls.sql             # Funciones de seguridad + políticas RLS
│   │   └── 00003_seed_rubrics.sql    # Rúbricas globales semilla
│   └── seed_demo.sql                 # Datos DEMO (usuarios, script, casos, actividad)
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   ├── page.tsx              # Landing
│   │   │   ├── login/page.tsx
│   │   │   ├── recuperar-contrasena/page.tsx
│   │   │   ├── restablecer/page.tsx
│   │   │   └── acceso-denegado/page.tsx   # Incluye estado "usuario inactivo"
│   │   ├── (admin)/admin/
│   │   │   ├── layout.tsx            # Sidebar admin
│   │   │   ├── page.tsx              # Dashboard (cards resumen)
│   │   │   ├── usuarios/  (+ /nuevo, /[id]/editar)
│   │   │   ├── instituciones/ programas/ cursos/ grupos/
│   │   │   ├── asignaciones/         # Profesores ↔ cursos
│   │   │   ├── rubricas/  (+ /[id])
│   │   │   ├── configuracion/        # Sistema + Gemini + límites
│   │   │   ├── estadisticas/
│   │   │   ├── auditoria/
│   │   │   ├── exportaciones/
│   │   │   └── pdfs/
│   │   ├── (teacher)/profesor/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # Dashboard
│   │   │   ├── cursos/  (+ /[id], /[id]/grupos)
│   │   │   ├── illness-scripts/      # Biblioteca
│   │   │   │   ├── nuevo/            # Asistente 15 pasos
│   │   │   │   └── [id]/  (+ /editar → nueva versión, /casos)
│   │   │   ├── casos/
│   │   │   │   ├── nuevo/            # Asistente 19 pasos
│   │   │   │   └── [id]/  (+ /editar, /duplicar, /etapas)
│   │   │   ├── actividades/
│   │   │   │   ├── nueva/
│   │   │   │   └── [id]/  (+ /seguimiento, /resultados, /resultados/[studentId])
│   │   │   └── exportaciones/
│   │   ├── (student)/estudiante/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # Dashboard
│   │   │   ├── cursos/
│   │   │   ├── actividades/  (+ /[id])
│   │   │   ├── resolver/[submissionId]/      # Pantalla de dos paneles por etapas
│   │   │   ├── resultado/[submissionId]/
│   │   │   └── historial/
│   │   └── api/
│   │       ├── evaluaciones/etapa/route.ts   # Llama evaluateStage
│   │       ├── evaluaciones/final/route.ts
│   │       ├── evaluaciones/reintentar/route.ts
│   │       ├── exportaciones/route.ts
│   │       ├── pdf/[submissionId]/route.ts
│   │       └── cron/cerrar-actividades/route.ts  # Vercel Cron
│   ├── components/
│   │   ├── ui/                       # shadcn/ui
│   │   ├── layout/                   # AppSidebar, Topbar, Breadcrumbs, RoleGuard
│   │   ├── shared/                   # StatusBadge, SummaryCard, DataTable, EmptyState
│   │   ├── wizards/                  # StepWizard genérico + pasos de script y caso
│   │   ├── resolver/                 # CasePanel, StageForm, StageProgressBar, FeedbackPanel
│   │   └── resultados/               # DimensionRadar, ScoreTable, SafetyFlagAlert
│   ├── lib/
│   │   ├── supabase/                 # client.ts, server.ts, admin.ts, middleware.ts
│   │   ├── gemini/
│   │   │   ├── client.ts             # Modelo desde env (GEMINI_MODEL), nunca en UI
│   │   │   ├── evaluateStage.ts
│   │   │   ├── generateFinalEvaluation.ts
│   │   │   ├── prompts/              # buildStageEvaluationPrompt.ts (versionado en código),
│   │   │   │                         # buildFinalEvaluationPrompt.ts, PROMPT_VERSION
│   │   │   ├── validateEvaluationJson.ts   # Zod + reparación + reintentos
│   │   │   ├── logLLMUsage.ts
│   │   │   └── checkConsumptionLimits.ts
│   │   ├── pdf/                      # StudentReport.tsx (react-pdf), generateStudentPdf.ts
│   │   ├── exports/                  # csv.ts, excel.ts, json.ts, anonymized.ts
│   │   ├── scoring/                  # weightedFinalScore.ts, levels.ts
│   │   ├── audit.ts                  # registrar eventos de auditoría
│   │   ├── notifications.ts
│   │   └── validations/              # Esquemas Zod: usuario, script, caso, actividad, etapa…
│   ├── actions/                      # Server Actions por dominio (users, scripts, cases,
│   │                                 # activities, submissions, rubrics, settings)
│   ├── types/                        # database.types.ts (generado), domain.ts, evaluation.ts
│   └── config/
│       ├── stages.ts                 # Las 15 etapas fijas + variante semiología (etapa 12)
│       ├── nav.ts                    # Menús de sidebar por rol
│       └── constants.ts
└── docs/                             # Guías de instalación, despliegue y pruebas
```

Decisiones clave: route groups por rol con `layout.tsx` propio (sidebar según rol); doble barrera de seguridad (middleware + validación server-side en cada action + RLS); Server Actions para mutaciones CRUD y API routes solo para procesos largos (evaluación, PDF, exportación, cron); el modelo Gemini se define en `GEMINI_MODEL` (variable de entorno) y se registra en `llm_usage_logs.model_used` en cada evaluación, sin selector en la UI.
