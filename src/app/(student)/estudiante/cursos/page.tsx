import type { Metadata } from "next";
import { BookOpenText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { LEVEL_LABEL } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Mis cursos" };

interface Row {
  group: {
    name: string;
    course: { name: string; formation_level: "semiologia" | "medicina_interna" } | null;
  } | null;
}

export default async function StudentCoursesPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("group_students")
    .select("group:groups(name, course:courses(name, formation_level))")
    .returns<Row[]>();

  return (
    <div className="space-y-6">
      <PageHeader title="Mis cursos" description="Cursos y grupos en los que estás matriculado." />
      {!rows || rows.length === 0 ? (
        <EmptyState icon={BookOpenText} title="Aún no estás en ningún curso" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map((row, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{row.group?.course?.name ?? "—"}</CardTitle>
                  {row.group?.course ? (
                    <Badge variant="open">{LEVEL_LABEL[row.group.course.formation_level]}</Badge>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Grupo: {row.group?.name ?? "—"}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
