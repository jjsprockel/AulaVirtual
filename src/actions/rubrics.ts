"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { rubricSaveSchema } from "@/lib/validations/admin";
import type { ActionResult } from "@/actions/auth";

/** Convierte un nombre en código estable: "Plan inicial" → "plan_inicial". */
function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

/** Guarda descriptores de nivel y dimensiones de una rúbrica global. */
export async function saveRubric(input: unknown): Promise<ActionResult> {
  const session = await requireRole("admin");

  const parsed = rubricSaveSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  // 1) Plantilla: descripción y descriptores de los 4 niveles.
  const { error: templateError } = await supabase
    .from("rubric_templates")
    .update({
      description: data.description || null,
      level_descriptors: data.level_descriptors,
      updated_by: session.userId,
    })
    .eq("id", data.template_id);

  if (templateError) {
    return { error: "No se pudo guardar la rúbrica. Intenta de nuevo." };
  }

  // 2) Dimensiones: actualizar existentes e insertar nuevas en orden.
  for (let i = 0; i < data.dimensions.length; i++) {
    const dim = data.dimensions[i]!;
    if (dim.id) {
      const { error } = await supabase
        .from("rubric_dimensions")
        .update({
          name: dim.name,
          description: dim.description || null,
          default_weight: dim.default_weight,
          is_active: dim.is_active,
          dimension_order: i + 1,
        })
        .eq("id", dim.id)
        .eq("rubric_template_id", data.template_id);
      if (error)
        return { error: `No se pudo guardar la dimensión "${dim.name}".` };
    } else {
      const { error } = await supabase.from("rubric_dimensions").insert({
        rubric_template_id: data.template_id,
        code: slugify(dim.name) || `dimension_${i + 1}`,
        name: dim.name,
        description: dim.description || null,
        default_weight: dim.default_weight,
        is_active: dim.is_active,
        dimension_order: i + 1,
      });
      if (error) {
        if (error.code === "23505")
          return {
            error: `Ya existe una dimensión con un nombre equivalente a "${dim.name}".`,
          };
        return { error: `No se pudo crear la dimensión "${dim.name}".` };
      }
    }
  }

  await logAudit({
    actorId: session.userId,
    action: "configuracion_cambiada",
    entityType: "rubric_templates",
    entityId: data.template_id,
    details: { scope: "rubrica" },
  });

  revalidatePath(`/admin/rubricas/${data.template_id}`);
  revalidatePath("/admin/rubricas");
  return { success: "Rúbrica guardada." };
}
