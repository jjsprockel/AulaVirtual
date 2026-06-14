import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { NAV_BY_ROLE } from "@/config/nav";
import { ROLE_LABEL } from "@/config/constants";
import { loadMyNotifications } from "@/lib/notifications-read";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Barrera 2: sesión + estado activo + rol admin (server-side).
  const { profile } = await requireRole("admin");
  const notifications = await loadMyNotifications();

  return (
    <AppShell
      fullName={profile.full_name}
      roleLabel={ROLE_LABEL.admin}
      notifications={notifications}
      sections={NAV_BY_ROLE.admin}
    >
      {children}
    </AppShell>
  );
}
