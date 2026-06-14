import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePenLine, Plus, Stethoscope } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ensureScriptDraft } from "@/actions/scripts";
import { createCase } from "@/actions/cases";
import { LEVEL_LABEL } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Illness script" };

const SECTIONS: Array<{ key: string; label: string }> = [
  { key: "teaching_objective", label: "Objetivo docente" },
  { key: "clinical_context", label: "Contexto clínico típico" },
  { key: "predisposing_factors", label: "Factores predisponentes" },
  { key: "pathophysiology", label: "Fisiopatología esencial" },
  { key: "frequent_manifestations", label: "Manifestaciones clínicas frecuentes" },
  { key: "key_semiologic_findings", label: "Hallazgos semiológicos clave" },
  { key: "discriminating_findings", label: "Hallazgos discriminantes" },
  { key: "probability_reducing_findings", label: "Hallazgos que disminuyen la probabilidad" },
  { key: "priority_differentials", label: "Diagnósticos diferenciales prioritarios" },
  { key: "model_problem_representation", label: "Representación del problema modelo" },
  { key: "frequent_cognitive_errors", label: "Errores cognitivos frecuentes" },
  { key: "guiding_questions", label: "Preguntas orientadoras" },
];

export default async function ScriptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: head }, { data: version }, { data: cases }] = await Promise.all([
    supabase
      .from("illness_scripts")
      .select("id, status, current_version, is_demo")
      .eq("id", id)
      .maybeSingle<{ id: string; status: string; current_version: number; is_demo: boolean }>(),
    supabase
      .from("illness_script_versions")
      .select("*")
      .eq("illness_script_id", id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle<Record<string, string | number | boolean | null>>(),
    supabase
      .from("clinical_cases")
      .select("id, status, versions:clinical_case_versions(title)")
      .eq("illness_script_id", id)
      .is("deleted_at", null)
      .order("version", { referencedTable: "clinical_case_versions", ascending: false })
      .limit(1, { referencedTable: "clinical_case_versions" }),
  ]);

  if (!head || !version) notFound();

  const isPublished = head.status === "publicado";

  return (
    <div className="space-y-6">
      <PageHeader
        title={String(version.name || "Illness script sin nombre")}
        description={`${LEVEL_LABEL[version.formation_level as "semiologia" | "medicina_interna"]} · versión ${head.current_version}`}
      >
        <form action={ensureScriptDraft.bind(null, id)}>
          <SubmitButton variant="outline">
            <FilePenLine aria-hidden="true" />
            {isPublished ? "Editar (nueva versión)" : "Continuar edición"}
          </SubmitButton>
        </form>
        {isPublished ? (
          <form action={createCase.bind(null, id)}>
            <SubmitButton>
              <Plus aria-hidden="true" />
              Crear caso
            </SubmitButton>
          </form>
        ) : null}
      </PageHeader>

      <div className="flex items-center gap-2">
        <StatusBadge status={head.status} />
        {head.is_demo ? <Badge variant="secondary">DEMO</Badge> : null}
        {!isPublished ? (
          <span className="text-sm text-muted-foreground">
            Los scripts en borrador no permiten crear casos.
          </span>
        ) : null}
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          {SECTIONS.map((section, i) => (
            <div key={section.key}>
              {i > 0 ? <Separator className="mb-4" /> : null}
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {section.label}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm">
                {String(version[section.key] ?? "").trim() || (
                  <span className="text-muted-foreground">— sin completar —</span>
                )}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Stethoscope className="size-4" aria-hidden="true" />
            Casos asociados
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!cases || cases.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Este illness script aún no tiene casos clínicos.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {cases.map((c) => (
                <li key={c.id as string} className="flex items-center justify-between gap-2 text-sm">
                  <Link
                    href={`/profesor/casos/${c.id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {(c.versions as Array<{ title: string }>)?.[0]?.title || "Caso sin título"}
                  </Link>
                  <StatusBadge status={c.status as string} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
