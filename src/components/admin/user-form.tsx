"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { z } from "zod";
import { createUser, updateUser } from "@/actions/users";
import { userCreateSchema } from "@/lib/validations/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface Option {
  id: string;
  name: string;
}

interface UserFormProps {
  mode: "crear" | "editar";
  courses: Option[];
  groups: Option[];
  initial?: {
    id: string;
    full_name: string;
    email: string;
    role: "admin" | "profesor" | "estudiante";
    institutional_code: string | null;
    status: "activo" | "inactivo";
    course_ids: string[];
    group_ids: string[];
  };
}

// En edición no hay contraseña; en creación es obligatoria.
const formSchema = userCreateSchema.extend({
  password: z.string().optional().or(z.literal("")),
});
type FormValues = z.infer<typeof formSchema>;

export function UserForm({ mode, courses, groups, initial }: UserFormProps) {
  const [serverError, setServerError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  const form = useForm<FormValues>({
    // En "crear" valida userCreateSchema (contraseña obligatoria); el cast
    // unifica el tipo del resolver sin alterar la validación en runtime.
    resolver: zodResolver(
      (mode === "crear" ? userCreateSchema : formSchema) as typeof formSchema,
    ),
    defaultValues: {
      full_name: initial?.full_name ?? "",
      email: initial?.email ?? "",
      password: "",
      role: initial?.role ?? "estudiante",
      institutional_code: initial?.institutional_code ?? "",
      status: initial?.status ?? "activo",
      course_ids: initial?.course_ids ?? [],
      group_ids: initial?.group_ids ?? [],
    },
  });

  const role = form.watch("role");

  function onSubmit(values: FormValues) {
    setServerError(undefined);
    startTransition(async () => {
      const result =
        mode === "crear"
          ? await createUser(values)
          : await updateUser({ ...values, id: initial!.id });
      if (result?.error) setServerError(result.error);
    });
  }

  const err = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos del usuario</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="full_name">Nombre completo</Label>
            <Input id="full_name" {...form.register("full_name")} aria-invalid={!!err.full_name} />
            {err.full_name ? <p className="text-xs text-destructive" role="alert">{err.full_name.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              disabled={mode === "editar"}
              {...form.register("email")}
              aria-invalid={!!err.email}
            />
            {mode === "editar" ? (
              <p className="text-xs text-muted-foreground">El correo no se puede cambiar.</p>
            ) : null}
            {err.email ? <p className="text-xs text-destructive" role="alert">{err.email.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="institutional_code">Código institucional</Label>
            <Input id="institutional_code" {...form.register("institutional_code")} />
          </div>

          {mode === "crear" ? (
            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña inicial</Label>
              <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} aria-invalid={!!err.password} />
              <p className="text-xs text-muted-foreground">
                El usuario podrá cambiarla con “Recuperar contraseña”.
              </p>
              {err.password ? <p className="text-xs text-destructive" role="alert">{err.password.message}</p> : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="role">Rol</Label>
            <Select id="role" {...form.register("role")}>
              <option value="estudiante">Estudiante</option>
              <option value="profesor">Profesor</option>
              <option value="admin">Administrador</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status">Estado</Label>
            <Select id="status" {...form.register("status")}>
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {role === "profesor" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cursos asignados</CardTitle>
          </CardHeader>
          <CardContent>
            {courses.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hay cursos creados.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      value={c.id}
                      className="size-4 accent-primary"
                      {...form.register("course_ids")}
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {role === "estudiante" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Grupos o cohortes</CardTitle>
          </CardHeader>
          <CardContent>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hay grupos creados.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {groups.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      value={g.id}
                      className="size-4 accent-primary"
                      {...form.register("group_ids")}
                    />
                    {g.name}
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {mode === "crear" ? "Crear usuario" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
