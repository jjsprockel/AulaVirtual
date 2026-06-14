"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { assignStudentToGroup, assignTeacherToCourse } from "@/actions/academic";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Option } from "@/components/admin/user-form";
import type { ActionResult } from "@/actions/auth";

function AssignForm({
  aLabel,
  bLabel,
  aOptions,
  bOptions,
  aField,
  bField,
  submitLabel,
  onAssign,
}: {
  aLabel: string;
  bLabel: string;
  aOptions: Option[];
  bOptions: Option[];
  aField: string;
  bField: string;
  submitLabel: string;
  onAssign: (input: Record<string, string>) => Promise<ActionResult>;
}) {
  const [a, setA] = React.useState("");
  const [b, setB] = React.useState("");
  const [message, setMessage] = React.useState<ActionResult>();
  const [pending, startTransition] = React.useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!a || !b) {
      setMessage({ error: "Selecciona ambas opciones." });
      return;
    }
    startTransition(async () => {
      const result = await onAssign({ [aField]: a, [bField]: b });
      setMessage(result);
      if (result.success) {
        setA("");
        setB("");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {message?.error ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{message.error}</AlertDescription>
        </Alert>
      ) : null}
      {message?.success ? (
        <Alert variant="success">
          <CheckCircle2 aria-hidden="true" />
          <AlertDescription>{message.success}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{aLabel}</Label>
          <Select value={a} onChange={(e) => setA(e.target.value)}>
            <option value="">Selecciona…</option>
            {aOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{bLabel}</Label>
          <Select value={b} onChange={(e) => setB(e.target.value)}>
            <option value="">Selecciona…</option>
            {bOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {submitLabel}
      </Button>
    </form>
  );
}

export function AssignTeacherForm({
  teachers,
  courses,
}: {
  teachers: Option[];
  courses: Option[];
}) {
  return (
    <AssignForm
      aLabel="Profesor"
      bLabel="Curso"
      aOptions={teachers}
      bOptions={courses}
      aField="teacher_id"
      bField="course_id"
      submitLabel="Asignar profesor"
      onAssign={(input) => assignTeacherToCourse(input)}
    />
  );
}

export function AssignStudentForm({
  students,
  groups,
}: {
  students: Option[];
  groups: Option[];
}) {
  return (
    <AssignForm
      aLabel="Estudiante"
      bLabel="Grupo"
      aOptions={students}
      bOptions={groups}
      aField="student_id"
      bField="group_id"
      submitLabel="Asignar estudiante"
      onAssign={(input) => assignStudentToGroup(input)}
    />
  );
}
