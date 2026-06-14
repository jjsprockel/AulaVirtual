import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthCard } from "@/components/shared/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Restablecer contraseña" };

export default async function ResetPasswordPage() {
  // Solo accesible con la sesión temporal del enlace de recuperación.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?error=enlace-invalido");

  return (
    <AuthCard
      title="Nueva contraseña"
      description="Crea una contraseña de al menos 8 caracteres."
    >
      <ResetForm />
    </AuthCard>
  );
}
