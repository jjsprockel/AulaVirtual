import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Escribe tu correo institucional.")
    .email("El correo no tiene un formato válido."),
  password: z.string().min(1, "Escribe tu contraseña."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const recoverSchema = z.object({
  email: z
    .string()
    .min(1, "Escribe tu correo institucional.")
    .email("El correo no tiene un formato válido."),
});
export type RecoverInput = z.infer<typeof recoverSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Las contraseñas no coinciden.",
    path: ["confirm"],
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
