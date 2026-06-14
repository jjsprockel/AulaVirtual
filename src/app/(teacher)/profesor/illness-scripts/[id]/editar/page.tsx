import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { ScriptWizard } from "@/components/wizards/script-wizard";
import type { ScriptDraftInput } from "@/lib/validations/teacher";

export const metadata: Metadata = { title: "Asistente de illness script" };

export default async function EditScriptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // El asistente SIEMPRE edita la versión en borrador. Si no existe
  // (script publicado sin borrador), se vuelve al detalle para crearla
  // explícitamente con "Editar (nueva versión)".
  const { data: draft } = await supabase
    .from("illness_script_versions")
    .select("*")
    .eq("illness_script_id", id)
    .eq("is_published", false)
    .maybeSingle<Record<string, string | null>>();

  if (!draft) redirect(`/profesor/illness-scripts/${id}`);

  const initial: ScriptDraftInput = {
    name: draft.name ?? "",
    formation_level:
      (draft.formation_level as "semiologia" | "medicina_interna") ?? "semiologia",
    teaching_objective: draft.teaching_objective ?? "",
    clinical_context: draft.clinical_context ?? "",
    predisposing_factors: draft.predisposing_factors ?? "",
    pathophysiology: draft.pathophysiology ?? "",
    frequent_manifestations: draft.frequent_manifestations ?? "",
    key_semiologic_findings: draft.key_semiologic_findings ?? "",
    discriminating_findings: draft.discriminating_findings ?? "",
    probability_reducing_findings: draft.probability_reducing_findings ?? "",
    priority_differentials: draft.priority_differentials ?? "",
    model_problem_representation: draft.model_problem_representation ?? "",
    frequent_cognitive_errors: draft.frequent_cognitive_errors ?? "",
    guiding_questions: draft.guiding_questions ?? "",
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asistente de illness script"
        description="Quince pasos. Puedes guardar el borrador en cualquier momento; para publicar, todos los campos son obligatorios."
      />
      <ScriptWizard scriptId={id} initial={initial} />
    </div>
  );
}
