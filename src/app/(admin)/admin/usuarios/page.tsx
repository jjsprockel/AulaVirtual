import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { toggleUserStatus } from "@/actions/users";
import { ROLE_LABEL } from "@/config/constants";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmitButton } from "@/components/shared/submit-button";
import type { Profile } from "@/types/domain";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, full_name, email, role, institutional_code, status, is_demo")
    .order("full_name");
  if (q) {
    // PostgREST usa comas y paréntesis como sintaxis: se retiran del término.
    const term = q.replace(/[,()]/g, " ").trim();
    if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  }

  const { data: users } = await query.returns<Profile[]>();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuarios"
        description="Crea, edita, activa e inactiva los usuarios de la plataforma."
      >
        <Button asChild>
          <Link href="/admin/usuarios/nuevo">
            <Plus aria-hidden="true" />
            Nuevo usuario
          </Link>
        </Button>
      </PageHeader>

      <form method="GET" className="relative max-w-sm" role="search">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por nombre o correo…"
          className="pl-9"
          aria-label="Buscar usuarios"
        />
      </form>

      {!users || users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={q ? "Sin resultados" : "Aún no hay usuarios"}
          text={
            q
              ? "Ningún usuario coincide con la búsqueda."
              : "Crea el primer usuario con el botón “Nuevo usuario”."
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Correo</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.full_name}
                      {user.is_demo ? (
                        <Badge variant="secondary" className="ml-2">DEMO</Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{user.email}</TableCell>
                    <TableCell>{ROLE_LABEL[user.role]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.institutional_code ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.status === "activo" ? "open" : "closed"}>
                        {user.status === "activo" ? "Activo" : "Inactivo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/admin/usuarios/${user.id}/editar`}>Editar</Link>
                        </Button>
                        <form action={toggleUserStatus.bind(null, user.id)}>
                          <SubmitButton variant="ghost" size="sm">
                            {user.status === "activo" ? "Inactivar" : "Activar"}
                          </SubmitButton>
                        </form>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
