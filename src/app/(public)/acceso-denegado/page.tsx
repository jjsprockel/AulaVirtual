import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/shared/auth-card";

export const metadata: Metadata = { title: "Acceso denegado" };

const CONTENT = {
  inactivo: {
    icon: UserX,
    title: "Tu cuenta está inactiva",
    text: "Un administrador desactivó tu cuenta. Si crees que es un error, contacta a tu institución para reactivarla.",
  },
  rol: {
    icon: ShieldAlert,
    title: "No tienes permiso para ver esta sección",
    text: "Tu rol no da acceso a la página que intentaste abrir. Entra desde tu propio panel.",
  },
  default: {
    icon: ShieldAlert,
    title: "Acceso denegado",
    text: "No tienes permiso para ver este contenido.",
  },
} as const;

export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ motivo?: string }>;
}) {
  const { motivo } = await searchParams;
  const content =
    motivo === "inactivo"
      ? CONTENT.inactivo
      : motivo === "rol"
        ? CONTENT.rol
        : CONTENT.default;
  const Icon = content.icon;

  return (
    <AuthCard title={content.title}>
      <div className="space-y-5 text-center">
        <Icon className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{content.text}</p>
        <Button asChild className="w-full">
          <Link href="/login">Ir a iniciar sesión</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
