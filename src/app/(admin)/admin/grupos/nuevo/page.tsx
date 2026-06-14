import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { GroupForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Nuevo grupo" };

export default async function NewGroupPage() {
  const supabase = await createClient();
  const { data: courses } = await supabase
    .from("courses").select("id, name").is("deleted_at", null).order("name").returns<Option[]>();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Nuevo grupo o cohorte" />
      <GroupForm courses={courses ?? []} />
    </div>
  );
}
