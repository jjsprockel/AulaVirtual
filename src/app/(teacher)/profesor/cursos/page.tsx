import type { Metadata } from "next";
import { BookOpenText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { LEVEL_LABEL } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Mis cursos" };

interface Row {
  course: {
    id: string;
    name: string;
    formation_level: "semiologia" | "medicina_interna";
    groups: Array<{ id: string; name: string; students: Array<{ count: number }> }>;
  } | null;
}

export default async function TeacherCoursesPage() {
  const supabase = await createClient();
  // RLS: course_teachers solo devuelve las asignaciones del profesor actual.
  const { data: rows } = await supabase
    .from("course_teachers")
    .select(
      "course:courses(id, name, formation_level, groups(id, name, students:group_students(count)))",
    )
    .returns<Row[]>();

  const courses = (rows ?? []).map((r) => r.course).filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mis cursos"
        description="Cursos asignados por el administrador, con sus grupos de estudiantes."
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpenText}
          title="Aún no tienes cursos asignados"
          text="Pide al administrador que te asigne a un curso para empezar."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <Card key={course!.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{course!.name}</CardTitle>
                  <Badge variant="open">{LEVEL_LABEL[course!.formation_level]}</Badge>
                </div>
                <CardDescription>
                  {course!.groups.length}{" "}
                  {course!.groups.length === 1 ? "grupo" : "grupos"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {course!.groups.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin grupos creados.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {course!.groups.map((g) => (
                      <li key={g.id} className="flex justify-between">
                        <span>{g.name}</span>
                        <span className="text-muted-foreground">
                          {g.students?.[0]?.count ?? 0} estudiantes
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
