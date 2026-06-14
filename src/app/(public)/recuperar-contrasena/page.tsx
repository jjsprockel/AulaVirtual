import type { Metadata } from "next";
import { AuthCard } from "@/components/shared/auth-card";
import { RecoverForm } from "./recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPasswordPage() {
  return (
    <AuthCard
      title="Recuperar contraseña"
      description="Te enviaremos un enlace para crear una contraseña nueva."
    >
      <RecoverForm />
    </AuthCard>
  );
}
