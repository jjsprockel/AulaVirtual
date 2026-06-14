import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { ROLE_HOME } from "@/config/constants";
import { AuthCard } from "@/components/shared/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Si ya hay sesión activa y perfil válido, ir directo al panel del rol.
  const session = await getSessionProfile();
  if (session && session.profile.status === "activo") {
    redirect(ROLE_HOME[session.profile.role]);
  }

  const { error } = await searchParams;

  return (
    <AuthCard
      title="Iniciar sesión"
      description="Entra con el correo registrado por tu institución."
    >
      <LoginForm
        linkError={
          error === "enlace-invalido"
            ? "El enlace de recuperación expiró o no es válido. Solicita uno nuevo."
            : undefined
        }
      />
    </AuthCard>
  );
}
