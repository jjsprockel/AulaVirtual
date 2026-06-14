import type { UserRole } from "@/types/domain";

export const APP_NAME = "Aula Clínica";
export const APP_TAGLINE = "ProfundaMente IA";

/** Ruta de inicio por rol tras autenticarse. */
export const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin",
  profesor: "/profesor",
  estudiante: "/estudiante",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Administrador",
  profesor: "Profesor",
  estudiante: "Estudiante",
};

/** Prefijos de ruta protegidos y el rol que exigen. */
export const PROTECTED_PREFIXES: Array<{ prefix: string; role: UserRole }> = [
  { prefix: "/admin", role: "admin" },
  { prefix: "/profesor", role: "profesor" },
  { prefix: "/estudiante", role: "estudiante" },
];
