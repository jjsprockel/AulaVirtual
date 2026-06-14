import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { InstitutionForm } from "@/components/admin/academic-forms";

export const metadata: Metadata = { title: "Editar institución" };

export default async function EditInstitutionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("institutions")
    .select("name, short_name")
    .eq("id", id)
    .maybeSingle<{ name: string; short_name: string | null }>();

  if (!row) notFound();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Editar institución" description={row.name} />
      <InstitutionForm initial={row} id={id} />
    </div>
  );
}
