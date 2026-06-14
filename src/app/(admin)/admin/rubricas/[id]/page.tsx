import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { RubricEditor } from "@/components/admin/rubric-editor";
import type { RubricSaveInput } from "@/lib/validations/admin";

export const metadata: Metadata = { title: "Editar rúbrica" };

interface Descriptors {
  insuficiente: string;
  basico: string;
  adecuado: string;
  excelente: string;
}

export default async function RubricDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: template }, { data: dimensions }] = await Promise.all([
    supabase
      .from("rubric_templates")
      .select("id, name, description, level_descriptors")
      .eq("id", id)
      .maybeSingle<{ id: string; name: string; description: string | null; level_descriptors: Descriptors }>(),
    supabase
      .from("rubric_dimensions")
      .select("id, name, description, default_weight, is_active")
      .eq("rubric_template_id", id)
      .order("dimension_order"),
  ]);

  if (!template) notFound();

  const initial: RubricSaveInput = {
    template_id: template.id,
    description: template.description ?? "",
    level_descriptors: template.level_descriptors,
    dimensions: (dimensions ?? []).map((d) => ({
      id: d.id as string,
      name: d.name as string,
      description: (d.description as string | null) ?? "",
      default_weight: Number(d.default_weight),
      is_active: d.is_active as boolean,
    })),
  };

  return (
    <div className="space-y-6">
      <PageHeader title={template.name} description="Rúbrica global editable." />
      <RubricEditor initial={initial} />
    </div>
  );
}
