"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionProfile, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import {
  caseDraftSchema,
  casePublishSchema,
  stageSaveSchema,
  type CaseDraftInput,
} from "@/lib/validations/teacher";
import { STAGES, stageInstruction, type FormationLevel } from "@/config/stages";
import type { ActionResult } from "@/actions/auth";

async function requireTeacherOrAdmin() {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo" || session.profile.role === "estudiante") {
    return requireRole("profesor");
  }
  return session;
}

/** Convierte los campos del asistente a las columnas de la versión del caso. */
function toVersionColumns(data: CaseDraftInput) {
  return {
    title: data.title ?? "",
    difficulty: data.difficulty,
    case_type: data.case_type,
    chief_complaint: data.chief_complaint || null,
    present_illness: data.present_illness || null,
    relevant_history: data.relevant_history || null,
    medications: data.medications || null,
    vital_signs: {
      fc: data.vs_fc || null,
      fr: data.vs_fr || null,
      ta: data.vs_ta || null,
      temp: data.vs_temp || null,
      sato2: data.vs_sato2 || null,
    },
    initial_physical_exam: data.initial_physical_exam || null,
    progressive_information: (data.progressive_information ?? [])
      .filter((p) => p.a || p.b)
      .map((p, i) => ({ orden: i + 1, titulo: p.a, contenido: p.b })),
    available_paraclinics: (data.available_paraclinics ?? [])
      .filter((p) => p.a || p.b)
      .map((p) => ({ nombre: p.a, resultado: p.b, disponible_en_etapa: 7 })),
    expected_main_diagnosis: data.expected_main_diagnosis || null,
    expected_differentials: data.expected_differentials || null,
    expected_discriminating_findings: data.expected_discriminating_findings || null,
    expected_cognitive_biases: data.expected_cognitive_biases || null,
    teacher_model_feedback: data.teacher_model_feedback || null,
  };
}

/** Crea las 15 etapas fijas para una versión de caso, con dimensiones por defecto. */
async function createFixedStages(
  caseVersionId: string,
  level: FormationLevel,
): Promise<void> {
  const supabase = await createClient();

  const { data: stages, error } = await supabase
    .from("case_stages")
    .insert(
      STAGES.map((s) => ({
        case_version_id: caseVersionId,
        stage_key: s.key,
        stage_order: s.order,
        instruction: stageInstruction(s, level),
        requires_response: s.requiresResponse,
        weight: s.defaultWeight,
        max_score: 4,
      })),
    )
    .select("id, stage_key");

  if (error || !stages) return;

  // Dimensiones por defecto según la rúbrica del nivel.
  const { data: dims } = await supabase
    .from("rubric_dimensions")
    .select("id, code, template:rubric_templates!inner(formation_level)")
    .eq("template.formation_level", level);

  const byCode = new Map(
    (dims ?? []).map((d) => [d.code as string, d.id as string]),
  );

  const links: Array<{ case_stage_id: string; dimension_id: string }> = [];
  for (const stage of stages) {
    const def = STAGES.find((s) => s.key === stage.stage_key);
    for (const code of def?.dimensionCodes[level] ?? []) {
      const dimensionId = byCode.get(code);
      if (dimensionId) {
        links.push({ case_stage_id: stage.id as string, dimension_id: dimensionId });
      }
    }
  }
  if (links.length > 0) {
    await supabase.from("case_stage_dimensions").insert(links);
  }
}

/**
 * Crea un caso (cabecera + versión 1 en borrador + 15 etapas fijas)
 * asociado a la última versión publicada del illness script elegido.
 */
export async function createCase(scriptId: string): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: scriptVersion } = await supabase
    .from("illness_script_versions")
    .select("id, formation_level")
    .eq("illness_script_id", scriptId)
    .eq("is_published", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; formation_level: FormationLevel }>();

  if (!scriptVersion) {
    redirect("/profesor/casos/nuevo?error=script-sin-publicar");
  }

  const { data: head, error } = await supabase
    .from("clinical_cases")
    .insert({
      illness_script_id: scriptId,
      status: "borrador",
      current_version: 1,
      created_by: session.userId,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !head) redirect("/profesor/casos?error=crear");

  const { data: version, error: versionError } = await supabase
    .from("clinical_case_versions")
    .insert({
      clinical_case_id: head.id,
      illness_script_version_id: scriptVersion.id,
      version: 1,
      title: "",
      difficulty: "basico",
      case_type: "prototipico",
      is_published: false,
      fictional_confirmed: true,
      created_by: session.userId,
    })
    .select("id")
    .single<{ id: string }>();

  if (versionError || !version) redirect("/profesor/casos?error=crear");

  await createFixedStages(version.id, scriptVersion.formation_level);

  await logAudit({
    actorId: session.userId,
    action: "caso_creado",
    entityType: "clinical_cases",
    entityId: head.id,
  });

  redirect(`/profesor/casos/${head.id}/editar`);
}

/** Duplica un caso (última versión, con etapas y dimensiones) como borrador propio. */
export async function duplicateCase(caseId: string): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: source } = await supabase
    .from("clinical_case_versions")
    .select("*")
    .eq("clinical_case_id", caseId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle<Record<string, unknown>>();

  if (!source) redirect("/profesor/casos");

  const { data: sourceCase } = await supabase
    .from("clinical_cases")
    .select("illness_script_id")
    .eq("id", caseId)
    .maybeSingle<{ illness_script_id: string }>();

  const { data: head, error } = await supabase
    .from("clinical_cases")
    .insert({
      illness_script_id: sourceCase?.illness_script_id,
      status: "borrador",
      current_version: 1,
      duplicated_from: caseId,
      created_by: session.userId,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !head) redirect("/profesor/casos?error=duplicar");

  const {
    id: sourceVersionId,
    clinical_case_id: _cc,
    version: _v,
    created_at: _ca,
    created_by: _cb,
    is_published: _ip,
    ...content
  } = source as { id: string } & Record<string, unknown>;

  const { data: version, error: versionError } = await supabase
    .from("clinical_case_versions")
    .insert({
      ...content,
      clinical_case_id: head.id,
      version: 1,
      title: `${String(content.title ?? "Caso")} (copia)`,
      is_published: false,
      created_by: session.userId,
    })
    .select("id")
    .single<{ id: string }>();

  if (versionError || !version) redirect("/profesor/casos?error=duplicar");

  await copyStages(sourceVersionId, version.id);

  await logAudit({
    actorId: session.userId,
    action: "caso_creado",
    entityType: "clinical_cases",
    entityId: head.id,
    details: { duplicado_de: caseId },
  });

  redirect(`/profesor/casos/${head.id}/editar`);
}

/** Copia las 15 etapas (y sus dimensiones) entre versiones de caso. */
async function copyStages(fromVersionId: string, toVersionId: string): Promise<void> {
  const supabase = await createClient();

  const { data: stages } = await supabase
    .from("case_stages")
    .select("*, dimensions:case_stage_dimensions(dimension_id)")
    .eq("case_version_id", fromVersionId)
    .order("stage_order");

  for (const stage of stages ?? []) {
    const { dimensions, id: _id, created_at: _c, updated_at: _u, ...cols } =
      stage as { dimensions: Array<{ dimension_id: string }>; id: string } & Record<string, unknown>;

    const { data: created } = await supabase
      .from("case_stages")
      .insert({ ...cols, case_version_id: toVersionId })
      .select("id")
      .single<{ id: string }>();

    if (created && dimensions.length > 0) {
      await supabase.from("case_stage_dimensions").insert(
        dimensions.map((d) => ({
          case_stage_id: created.id,
          dimension_id: d.dimension_id,
        })),
      );
    }
  }
}

/** c17 (casos) — garantiza versión en borrador; clona la publicada si no existe. */
export async function ensureCaseDraft(caseId: string): Promise<void> {
  const session = await requireTeacherOrAdmin();
  const supabase = await createClient();

  const { data: draft } = await supabase
    .from("clinical_case_versions")
    .select("id")
    .eq("clinical_case_id", caseId)
    .eq("is_published", false)
    .maybeSingle();

  if (!draft) {
    const { data: latest } = await supabase
      .from("clinical_case_versions")
      .select("*")
      .eq("clinical_case_id", caseId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle<Record<string, unknown>>();

    if (!latest) redirect("/profesor/casos");

    const { id: latestId, version, created_at: _c, ...content } = latest as {
      id: string;
      version: number;
      created_at: string;
    } & Record<string, unknown>;

    const { data: created, error } = await supabase
      .from("clinical_case_versions")
      .insert({
        ...content,
        version: Number(version) + 1,
        is_published: false,
        created_by: session.userId,
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !created) redirect(`/profesor/casos/${caseId}?error=version`);

    await copyStages(latestId, created.id);

    await logAudit({
      actorId: session.userId,
      action: "caso_editado",
      entityType: "clinical_cases",
      entityId: caseId,
      details: { nueva_version: Number(version) + 1 },
    });
  }

  redirect(`/profesor/casos/${caseId}/editar`);
}

/** Guarda el borrador del asistente de caso. */
export async function saveCaseDraft(
  caseId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireTeacherOrAdmin();

  const parsed = caseDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("clinical_case_versions")
    .update(toVersionColumns(parsed.data))
    .eq("clinical_case_id", caseId)
    .eq("is_published", false);

  if (error) return { error: "No se pudo guardar el borrador." };

  revalidatePath(`/profesor/casos/${caseId}/editar`);
  return { success: "Borrador guardado." };
}

/** Publica el caso clínico (sección 9: campos obligatorios completos). */
export async function publishCase(
  caseId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await requireTeacherOrAdmin();

  const parsed = casePublishSchema.safeParse(input);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.message);
    return {
      error: `Para publicar faltan campos obligatorios: ${missing[0]}${
        missing.length > 1 ? ` (y ${missing.length - 1} más).` : ""
      }`,
    };
  }

  const supabase = await createClient();
  const { data: published, error } = await supabase
    .from("clinical_case_versions")
    .update({ ...toVersionColumns(parsed.data), is_published: true })
    .eq("clinical_case_id", caseId)
    .eq("is_published", false)
    .select("version")
    .maybeSingle<{ version: number }>();

  if (error || !published) {
    return { error: "No hay una versión en borrador para publicar." };
  }

  await supabase
    .from("clinical_cases")
    .update({
      status: "publicado",
      current_version: published.version,
      updated_by: session.userId,
    })
    .eq("id", caseId);

  await logAudit({
    actorId: session.userId,
    action: "caso_publicado",
    entityType: "clinical_cases",
    entityId: caseId,
    details: { version: published.version },
  });

  revalidatePath("/profesor/casos");
  redirect(`/profesor/casos/${caseId}`);
}

/** Guarda una etapa del editor (solo versiones en borrador, por RLS). */
export async function saveStage(input: unknown): Promise<ActionResult> {
  await requireTeacherOrAdmin();

  const parsed = stageSaveSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("case_stages")
    .update({
      instruction: data.instruction,
      revealed_information: data.revealed_information || null,
      expected_answer: data.expected_answer || null,
      evaluation_criteria: data.evaluation_criteria || null,
      model_feedback: data.model_feedback || null,
      weight: data.weight,
    })
    .eq("id", data.stage_id);

  if (error) {
    return {
      error:
        "No se pudo guardar la etapa. Solo se editan etapas de versiones en borrador.",
    };
  }

  // Reemplazar dimensiones vinculadas.
  await supabase.from("case_stage_dimensions").delete().eq("case_stage_id", data.stage_id);
  if (data.dimension_ids.length > 0) {
    await supabase.from("case_stage_dimensions").insert(
      data.dimension_ids.map((dimension_id) => ({
        case_stage_id: data.stage_id,
        dimension_id,
      })),
    );
  }

  return { success: "Etapa guardada." };
}
