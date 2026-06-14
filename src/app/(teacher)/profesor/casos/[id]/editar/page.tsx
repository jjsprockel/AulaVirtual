import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { CaseWizard } from "@/components/wizards/case-wizard";
import type { CaseDraftInput } from "@/lib/validations/teacher";

export const metadata: Metadata = { title: "Asistente de caso clínico" };

export default async function EditCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: draft } = await supabase
    .from("clinical_case_versions")
    .select("*, script:illness_script_versions(name, formation_level)")
    .eq("clinical_case_id", id)
    .eq("is_published", false)
    .maybeSingle<
      Record<string, unknown> & {
        script: { name: string; formation_level: "semiologia" | "medicina_interna" } | null;
      }
    >();

  if (!draft) redirect(`/profesor/casos/${id}`);

  const vitals = (draft.vital_signs ?? {}) as Record<string, string | null>;
  const progressive = (draft.progressive_information ?? []) as Array<{
    titulo?: string;
    contenido?: string;
  }>;
  const paraclinics = (draft.available_paraclinics ?? []) as Array<{
    nombre?: string;
    resultado?: string;
  }>;

  const str = (key: string) => String(draft[key] ?? "");

  const initial: CaseDraftInput = {
    title: str("title"),
    difficulty: (draft.difficulty as CaseDraftInput["difficulty"]) ?? "basico",
    case_type: (draft.case_type as CaseDraftInput["case_type"]) ?? "prototipico",
    chief_complaint: str("chief_complaint"),
    present_illness: str("present_illness"),
    relevant_history: str("relevant_history"),
    medications: str("medications"),
    vs_fc: vitals.fc ?? "",
    vs_fr: vitals.fr ?? "",
    vs_ta: vitals.ta ?? "",
    vs_temp: vitals.temp ?? "",
    vs_sato2: vitals.sato2 ?? "",
    initial_physical_exam: str("initial_physical_exam"),
    progressive_information: progressive.map((p) => ({
      a: p.titulo ?? "",
      b: p.contenido ?? "",
    })),
    available_paraclinics: paraclinics.map((p) => ({
      a: p.nombre ?? "",
      b: p.resultado ?? "",
    })),
    expected_main_diagnosis: str("expected_main_diagnosis"),
    expected_differentials: str("expected_differentials"),
    expected_discriminating_findings: str("expected_discriminating_findings"),
    expected_cognitive_biases: str("expected_cognitive_biases"),
    teacher_model_feedback: str("teacher_model_feedback"),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asistente de caso clínico"
        description="Diecinueve pasos. Guarda el borrador en cualquier momento; para publicar, los campos obligatorios deben estar completos."
      />
      <CaseWizard
        caseId={id}
        scriptName={draft.script?.name ?? "—"}
        formationLevel={draft.script?.formation_level ?? "semiologia"}
        initial={initial}
      />
    </div>
  );
}
