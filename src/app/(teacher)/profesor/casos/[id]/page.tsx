import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, FilePenLine, ListOrdered } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { duplicateCase, ensureCaseDraft } from "@/actions/cases";
import { CASE_TYPE_LABEL, DIFFICULTY_LABEL } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Caso clínico" };

const TEACHER_SECTIONS: Array<{ key: string; label: string }> = [
  { key: "chief_complaint", label: "Motivo de consulta" },
  { key: "present_illness", label: "Enfermedad actual" },
  { key: "relevant_history", label: "Antecedentes relevantes" },
  { key: "medications", label: "Medicamentos" },
  { key: "initial_physical_exam", label: "Examen físico inicial" },
  { key: "expected_main_diagnosis", label: "Diagnóstico principal esperado" },
  { key: "expected_differentials", label: "Diagnósticos diferenciales esperados" },
  { key: "expected_discriminating_findings", label: "Hallazgos discriminantes esperados" },
  { key: "expected_cognitive_biases", label: "Sesgos cognitivos esperados" },
  { key: "teacher_model_feedback", label: "Retroalimentación modelo" },
];

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: head }, { data: version }] = await Promise.all([
    supabase
      .from("clinical_cases")
      .select("id, status, current_version, is_demo, illness_script_id")
      .eq("id", id)
      .maybeSingle<{
        id: string; status: string; current_version: number;
        is_demo: boolean; illness_script_id: string;
      }>(),
    supabase
      .from("clinical_case_versions")
      .select("*, script:illness_script_versions(name)")
      .eq("clinical_case_id", id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle<Record<string, unknown> & { script: { name: string } | null }>(),
  ]);

  if (!head || !version) notFound();

  const vitals = (version.vital_signs ?? {}) as Record<string, string | null>;

  return (
    <div className="space-y-6">
      <PageHeader
        title={String(version.title || "Caso sin título")}
        description={`Illness script: ${version.script?.name ?? "—"} · versión ${head.current_version}`}
      >
        <form action={ensureCaseDraft.bind(null, id)}>
          <SubmitButton variant="outline">
            <FilePenLine aria-hidden="true" />
            {head.status === "publicado" ? "Editar (nueva versión)" : "Continuar edición"}
          </SubmitButton>
        </form>
        <form action={duplicateCase.bind(null, id)}>
          <SubmitButton variant="outline">
            <Copy aria-hidden="true" />
            Duplicar
          </SubmitButton>
        </form>
        <Button asChild variant="outline">
          <Link href={`/profesor/casos/${id}/etapas`}>
            <ListOrdered aria-hidden="true" />
            Etapas
          </Link>
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={head.status} />
        <Badge variant="secondary">
          {DIFFICULTY_LABEL[String(version.difficulty)] ?? String(version.difficulty)}
        </Badge>
        <Badge variant="secondary">
          {CASE_TYPE_LABEL[String(version.case_type)] ?? String(version.case_type)}
        </Badge>
        {head.is_demo ? <Badge variant="secondary">DEMO</Badge> : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contenido del caso (vista del profesor)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {TEACHER_SECTIONS.slice(0, 4).map((s) => (
            <div key={s.key}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="mt-1 whitespace-pre-wrap">
                {String(version[s.key] ?? "").trim() || <span className="text-muted-foreground">—</span>}
              </p>
            </div>
          ))}
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Signos vitales</p>
            <p className="mt-1">
              FC {vitals.fc ?? "—"} · FR {vitals.fr ?? "—"} · TA {vitals.ta ?? "—"} ·
              T° {vitals.temp ?? "—"} · SatO₂ {vitals.sato2 ?? "—"}
            </p>
          </div>
          {TEACHER_SECTIONS.slice(4).map((s) => (
            <div key={s.key}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="mt-1 whitespace-pre-wrap">
                {String(version[s.key] ?? "").trim() || <span className="text-muted-foreground">—</span>}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
