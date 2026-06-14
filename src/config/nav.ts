import type { UserRole } from "@/types/domain";
import {
  Activity,
  BarChart3,
  BookOpenText,
  Building2,
  ClipboardList,
  FileDown,
  FileText,
  FolderKanban,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  ScrollText,
  Settings,
  ShieldAlert,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

export const NAV_BY_ROLE: Record<UserRole, NavSection[]> = {
  admin: [
    {
      items: [{ title: "Panel", href: "/admin", icon: LayoutDashboard }],
    },
    {
      label: "Gestión académica",
      items: [
        { title: "Usuarios", href: "/admin/usuarios", icon: Users },
        { title: "Instituciones", href: "/admin/instituciones", icon: Building2 },
        { title: "Programas", href: "/admin/programas", icon: GraduationCap },
        { title: "Cursos", href: "/admin/cursos", icon: BookOpenText },
        { title: "Grupos", href: "/admin/grupos", icon: FolderKanban },
      ],
    },
    {
      label: "Evaluación",
      items: [
        { title: "Rúbricas", href: "/admin/rubricas", icon: ListChecks },
        { title: "Estadísticas", href: "/admin/estadisticas", icon: BarChart3 },
        { title: "Exportaciones", href: "/admin/exportaciones", icon: FileDown },
      ],
    },
    {
      label: "Sistema",
      items: [
        { title: "Configuración", href: "/admin/configuracion", icon: Settings },
        { title: "Auditoría", href: "/admin/auditoria", icon: ShieldAlert },
      ],
    },
  ],
  profesor: [
    {
      items: [{ title: "Panel", href: "/profesor", icon: LayoutDashboard }],
    },
    {
      label: "Docencia",
      items: [
        { title: "Mis cursos", href: "/profesor/cursos", icon: BookOpenText },
        { title: "Illness scripts", href: "/profesor/illness-scripts", icon: ScrollText },
        { title: "Casos clínicos", href: "/profesor/casos", icon: Stethoscope },
        { title: "Actividades", href: "/profesor/actividades", icon: Activity },
      ],
    },
    {
      label: "Resultados",
      items: [
        { title: "Exportaciones", href: "/profesor/exportaciones", icon: FileDown },
      ],
    },
  ],
  estudiante: [
    {
      items: [{ title: "Panel", href: "/estudiante", icon: LayoutDashboard }],
    },
    {
      label: "Mi aprendizaje",
      items: [
        { title: "Mis cursos", href: "/estudiante/cursos", icon: BookOpenText },
        { title: "Actividades", href: "/estudiante/actividades", icon: ClipboardList },
        { title: "Historial", href: "/estudiante/historial", icon: History },
      ],
    },
  ],
};

export const NAV_FOOTNOTE: Record<UserRole, NavItem | null> = {
  admin: { title: "Registros del LLM", href: "/admin/configuracion/consumo", icon: FileText },
  profesor: null,
  estudiante: null,
};
