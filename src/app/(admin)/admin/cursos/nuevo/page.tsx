import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { CourseForm } from "@/components/admin/academic-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Nuevo curso" };

export default async function NewCoursePage() {
  const supabase = await createClient();
  const { data: programs } = await supabase
    .from("programs").select("id, name").is("deleted_at", null).order("name").returns<Option[]>();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Nuevo curso" />
      <CourseForm programs={programs ?? []} />
    </div>
  );
}
