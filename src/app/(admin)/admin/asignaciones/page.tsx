import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import {
  removeStudentFromGroup,
  removeTeacherFromCourse,
} from "@/actions/academic";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { AssignStudentForm, AssignTeacherForm } from "@/components/admin/assignment-forms";
import type { Option } from "@/components/admin/user-form";

export const metadata: Metadata = { title: "Asignaciones" };

interface TeacherAssignment {
  id: string;
  teacher: { full_name: string } | null;
  course: { name: string } | null;
}
interface StudentAssignment {
  id: string;
  student: { full_name: string } | null;
  group: { name: string; course: { name: string } | null } | null;
}

export default async function AssignmentsPage() {
  const supabase = await createClient();

  const [
    { data: teachers },
    { data: students },
    { data: courses },
    { data: groups },
    { data: teacherAssignments },
    { data: studentAssignments },
  ] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "profesor").eq("status", "activo").order("full_name"),
    supabase.from("profiles").select("id, full_name").eq("role", "estudiante").eq("status", "activo").order("full_name"),
    supabase.from("courses").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
    supabase.from("groups").select("id, name").is("deleted_at", null).order("name").returns<Option[]>(),
    supabase
      .from("course_teachers")
      .select("id, teacher:profiles!course_teachers_teacher_id_fkey(full_name), course:courses(name)")
      .order("created_at", { ascending: false })
      .returns<TeacherAssignment[]>(),
    supabase
      .from("group_students")
      .select("id, student:profiles!group_students_student_id_fkey(full_name), group:groups(name, course:courses(name))")
      .order("created_at", { ascending: false })
      .returns<StudentAssignment[]>(),
  ]);

  const teacherOptions: Option[] = (teachers ?? []).map((t) => ({
    id: t.id as string,
    name: t.full_name as string,
  }));
  const studentOptions: Option[] = (students ?? []).map((s) => ({
    id: s.id as string,
    name: s.full_name as string,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asignaciones"
        description="Asigna profesores a cursos y estudiantes a grupos."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profesores en cursos</CardTitle>
            <CardDescription>Un profesor puede estar en varios cursos.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <AssignTeacherForm teachers={teacherOptions} courses={courses ?? []} />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profesor</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(teacherAssignments ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.teacher?.full_name ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{row.course?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <form action={removeTeacherFromCourse.bind(null, row.id)}>
                        <SubmitButton variant="ghost" size="sm">Quitar</SubmitButton>
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
                {(teacherAssignments ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      Sin asignaciones todavía.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estudiantes en grupos</CardTitle>
            <CardDescription>Cada estudiante pertenece a uno o más grupos.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <AssignStudentForm students={studentOptions} groups={groups ?? []} />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estudiante</TableHead>
                  <TableHead>Grupo</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(studentAssignments ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.student?.full_name ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.group?.name ?? "—"}
                      {row.group?.course?.name ? ` · ${row.group.course.name}` : ""}
                    </TableCell>
                    <TableCell className="text-right">
                      <form action={removeStudentFromGroup.bind(null, row.id)}>
                        <SubmitButton variant="ghost" size="sm">Quitar</SubmitButton>
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
                {(studentAssignments ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      Sin matrículas todavía.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
