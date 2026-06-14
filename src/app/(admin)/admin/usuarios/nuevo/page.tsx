import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { UserForm, type Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Nuevo usuario" };

export default async function NewUserPage() {
  const supabase = await createClient();
  const [{ data: courses }, { data: groups }] = await Promise.all([
    supabase.from("courses").select("id, name").order("name").returns<Option[]>(),
    supabase.from("groups").select("id, name").order("name").returns<Option[]>(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nuevo usuario"
        description="El registro es manual: no existe registro libre en la plataforma."
      />
      <UserForm mode="crear" courses={courses ?? []} groups={groups ?? []} />
    </div>
  );
}
