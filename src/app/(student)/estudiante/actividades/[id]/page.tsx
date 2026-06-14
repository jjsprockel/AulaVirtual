import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, PlayCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { startCase } from "@/actions/submissions";
import { CASE_TYPE_LABEL, DIFFICULTY_LABEL } from "@/config/stages";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Actividad" };

interface CaseRow {
  id: string; // activity_case_id
  case_order: number;
  version: {
    title: string;
    difficulty: string;
    case_type: string;
  } | null;
}

export default async function StudentActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionProfile();
  const supabase = await createClient();

  const { data: activity } = await supabase
    .from("activities")
    .select(
      "id, name, status, description, course:courses(name), cases:activity_cases(id, case_order, version:clinical_case_versions(title, difficulty, case_type))",
    )
    .eq("id", id)
    .maybeSingle<{
      id: string; name: string; status: string; description: string | null;
      course: { name: string } | null; cases: CaseRow[];
    }>();

  if (!activity) notFound();

  // Estado de las entregas propias por activity_case.
  const { data: subs } = await supabase
    .from("submissions")
    .select("id, status, activity_case_id")
    .eq("student_id", session?.userId ?? "");

  const subByCase = new Map(
    (subs ?? []).map((s) => [
      s.activity_case_id as string,
      { id: s.id as string, status: s.status as string },
    ]),
  );

  const isOpen = activity.status === "abierta";
  const cases = activity.cases.sort((a, b) => a.case_order - b.case_order);

  return (
    <div className="space-y-6">
      <PageHeader title={activity.name} description={activity.course?.name ?? undefined}>
        <StatusBadge status={activity.status} />
      </PageHeader>

      {activity.description ? (
        <p className="text-sm text-muted-foreground">{activity.description}</p>
      ) : null}

      <div className="grid gap-4">
        {cases.map((c) => {
          const sub = subByCase.get(c.id);
          const status = sub?.status ?? "no_iniciada";
          const evaluated = status === "evaluada";
          const inProgress = status === "en_progreso";

          return (
            <Card key={c.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{c.version?.title ?? "Caso"}</span>
                    {evaluated ? (
                      <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.version ? (
                      <>
                        <Badge variant="secondary">
                          {DIFFICULTY_LABEL[c.version.difficulty] ?? c.version.difficulty}
                        </Badge>
                        <Badge variant="secondary">
                          {CASE_TYPE_LABEL[c.version.case_type] ?? c.version.case_type}
                        </Badge>
                      </>
                    ) : null}
                    <StatusBadge status={status} />
                  </div>
                </div>

                <div>
                  {evaluated ? (
                    <a
                      href={`/estudiante/resultado/${sub!.id}`}
                      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Ver resultado
                    </a>
                  ) : isOpen ? (
                    <form action={startCase.bind(null, c.id)}>
                      <SubmitButton size="sm">
                        {inProgress ? (
                          <>
                            <Clock aria-hidden="true" />
                            Continuar
                          </>
                        ) : (
                          <>
                            <PlayCircle aria-hidden="true" />
                            Resolver
                          </>
                        )}
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="text-sm text-muted-foreground">Actividad cerrada</span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Cada caso se resuelve una sola vez, por etapas. La información se revela
        progresivamente y cada etapa se evalúa al enviarla.
      </p>
    </div>
  );
}
