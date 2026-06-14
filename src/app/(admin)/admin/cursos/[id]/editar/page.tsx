import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { CourseForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Editar curso" };

export default async function EditCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: row }, { data: programs }] = await Promise.all([
    supabase.from("courses").select("name, program_id, formation_level").eq("id", id)
      .maybeSingle<{ name: string; program_id: string; formation_level: "semiologia" | "medicina_interna" }>(),
    supabase.from("programs").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
  ]);

  if (!row) notFound();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Editar curso" description={row.name} />
      <CourseForm programs={programs ?? []} initial={row} id={id} />
    </div>
  );
}
