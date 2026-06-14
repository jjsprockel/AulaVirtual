/** Tipos de dominio mínimos de la fase de autenticación.
 *  Tras la Fase 2 se reemplazan por los generados con `npm run types:db`. */

export type UserRole = "admin" | "profesor" | "estudiante";
export type UserStatus = "activo" | "inactivo";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  institutional_code: string | null;
  status: UserStatus;
  is_demo: boolean;
}
