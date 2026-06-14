import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { ProgramForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Editar programa" };

export default async function EditProgramPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: row }, { data: institutions }] = await Promise.all([
    supabase.from("programs").select("name, institution_id").eq("id", id)
      .maybeSingle<{ name: string; institution_id: string }>(),
    supabase.from("institutions").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
  ]);

  if (!row) notFound();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Editar programa" description={row.name} />
      <ProgramForm institutions={institutions ?? []} initial={row} id={id} />
    </div>
  );
}
