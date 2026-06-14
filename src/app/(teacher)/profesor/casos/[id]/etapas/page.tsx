import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FilePenLine, ListOrdered } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ensureCaseDraft } from "@/actions/cases";
import { STAGES } from "@/config/stages";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmitButton } from "@/components/shared/submit-button";
import {
  StageEditor,
  type DimensionOption,
  type StageData,
} from "@/components/teacher/stage-editor";

export const metadata: Metadata = { title: "Editor de etapas" };

export default async function StageEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: draft } = await supabase
    .from("clinical_case_versions")
    .select("id, title, script:illness_script_versions(formation_level)")
    .eq("clinical_case_id", id)
    .eq("is_published", false)
    .maybeSingle<{
      id: string;
      title: string;
      script: { formation_level: "semiologia" | "medicina_interna" } | null;
    }>();

  if (!draft) {
    // Las versiones publicadas son inmutables: ofrecer crear una versión nueva.
    const { data: head } = await supabase
      .from("clinical_cases")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (!head) notFound();

    return (
      <div className="space-y-6">
        <PageHeader title="Editor de etapas" />
        <EmptyState
          icon={ListOrdered}
          title="No hay una versión en borrador"
          text="Las versiones publicadas son inmutables. Crea una versión nueva del caso para editar sus etapas."
        >
          <form action={ensureCaseDraft.bind(null, id)}>
            <SubmitButton>
              <FilePenLine aria-hidden="true" />
              Editar (nueva versión)
            </SubmitButton>
          </form>
        </EmptyState>
      </div>
    );
  }

  const level = draft.script?.formation_level ?? "semiologia";

  const [{ data: stages }, { data: dims }] = await Promise.all([
    supabase
      .from("case_stages")
      .select("*, links:case_stage_dimensions(dimension_id)")
      .eq("case_version_id", draft.id)
      .order("stage_order"),
    supabase
      .from("rubric_dimensions")
      .select("id, name, template:rubric_templates!inner(formation_level)")
      .eq("template.formation_level", level)
      .eq("is_active", true)
      .order("dimension_order"),
  ]);

  const titleByKey = new Map(STAGES.map((s) => [s.key, s.title]));

  const stageData: StageData[] = (stages ?? []).map((s) => ({
    id: s.id as string,
    stage_order: s.stage_order as number,
    title: titleByKey.get(s.stage_key as string) ?? (s.stage_key as string),
    instruction: (s.instruction as string) ?? "",
    revealed_information: (s.revealed_information as string | null) ?? "",
    expected_answer: (s.expected_answer as string | null) ?? "",
    evaluation_criteria: (s.evaluation_criteria as string | null) ?? "",
    model_feedback: (s.model_feedback as string | null) ?? "",
    weight: Number(s.weight),
    requires_response: s.requires_response as boolean,
    dimension_ids: ((s.links as Array<{ dimension_id: string }>) ?? []).map(
      (l) => l.dimension_id,
    ),
  }));

  const dimensions: DimensionOption[] = (dims ?? []).map((d) => ({
    id: d.id as string,
    name: d.name as string,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editor de etapas"
        description={`${draft.title || "Caso sin título"} · Las 15 etapas son fijas; aquí defines instrucción, información revelada, respuesta esperada, criterios, peso y dimensiones de cada una.`}
      />
      <StageEditor stages={stageData} dimensions={dimensions} />
    </div>
  );
}
