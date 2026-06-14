import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { UserForm, type Option } from "@/components/admin/user-form";
import type { Profile } from "@/types/domain";

export const metadata: Metadata = { title: "Editar usuario" };

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: user }, { data: courses }, { data: groups }, { data: ct }, { data: gs }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, role, institutional_code, status, is_demo")
        .eq("id", id)
        .maybeSingle<Profile>(),
      supabase.from("courses").select("id, name").order("name").returns<Option[]>(),
      supabase.from("groups").select("id, name").order("name").returns<Option[]>(),
      supabase.from("course_teachers").select("course_id").eq("teacher_id", id),
      supabase.from("group_students").select("group_id").eq("student_id", id),
    ]);

  if (!user) notFound();

  return (
    <div className="space-y-6">
      <PageHeader title="Editar usuario" description={user.email} />
      <UserForm
        mode="editar"
        courses={courses ?? []}
        groups={groups ?? []}
        initial={{
          ...user,
          course_ids: (ct ?? []).map((r) => r.course_id as string),
          group_ids: (gs ?? []).map((r) => r.group_id as string),
        }}
      />
    </div>
  );
}
