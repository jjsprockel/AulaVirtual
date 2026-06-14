import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { ProgramForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Nuevo programa" };

export default async function NewProgramPage() {
  const supabase = await createClient();
  const { data: institutions } = await supabase
    .from("institutions").select("id, name").is("deleted_at", null).order("name").returns<Option[]>();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Nuevo programa" />
      <ProgramForm institutions={institutions ?? []} />
    </div>
  );
}
