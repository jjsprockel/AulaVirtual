import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import {
  ActivityForm,
  type CaseOption,
  type CourseOption,
  type GroupOption,
} from "@/components/teacher/activity-form";

export const metadata: Metadata = { title: "Nueva actividad" };

interface CaseVersionRow {
  id: string;
  clinical_case_id: string;
  version: number;
  title: string;
  difficulty: string;
  script: { name: string; formation_level: "semiologia" | "medicina_interna" } | null;
}

export default async function NewActivityPage() {
  const supabase = await createClient();

  const [{ data: courseRows }, { data: groupRows }, { data: caseRows }] =
    await Promise.all([
      // RLS: solo cursos del profesor.
      supabase
        .from("course_teachers")
        .select("course:courses(id, name, formation_level)"),
      supabase.from("groups").select("id, name, course_id").is("deleted_at", null),
      supabase
        .from("clinical_case_versions")
        .select(
          "id, clinical_case_id, version, title, difficulty, script:illness_script_versions(name, formation_level)",
        )
        .eq("is_published", true)
        .order("version", { ascending: false })
        .returns<CaseVersionRow[]>(),
    ]);

  const courses: CourseOption[] = (courseRows ?? [])
    .map((r) => r.course as unknown as CourseOption | null)
    .filter((c): c is CourseOption => Boolean(c));

  const groups: GroupOption[] = (groupRows ?? []).map((g) => ({
    id: g.id as string,
    name: g.name as string,
    course_id: g.course_id as string,
  }));

  // Última versión publicada de cada caso.
  const seen = new Set<string>();
  const cases: CaseOption[] = (caseRows ?? [])
    .filter((v) => {
      if (seen.has(v.clinical_case_id)) return false;
      seen.add(v.clinical_case_id);
      return true;
    })
    .map((v) => ({
      versionId: v.id,
      title: v.title || "Caso sin título",
      scriptName: v.script?.name ?? "—",
      difficulty: v.difficulty,
      formation_level: v.script?.formation_level ?? "semiologia",
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nueva actividad"
        description="La actividad se crea en borrador; podrás ajustar pesos de rúbrica y abrirla desde su detalle."
      />
      <ActivityForm courses={courses} groups={groups} cases={cases} />
    </div>
  );
}
