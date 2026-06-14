import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { GroupForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Editar grupo" };

export default async function EditGroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: row }, { data: courses }] = await Promise.all([
    supabase.from("groups").select("name, course_id").eq("id", id)
      .maybeSingle<{ name: string; course_id: string }>(),
    supabase.from("courses").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
  ]);

  if (!row) notFound();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Editar grupo" description={row.name} />
      <GroupForm courses={courses ?? []} initial={row} id={id} />
    </div>
  );
}
