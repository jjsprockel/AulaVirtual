import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { NAV_BY_ROLE } from "@/config/nav";
import { ROLE_LABEL } from "@/config/constants";
import { loadMyNotifications } from "@/lib/notifications-read";

export default async function StudentLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { profile } = await requireRole("estudiante");
  const notifications = await loadMyNotifications();

  return (
    <AppShell
      fullName={profile.full_name}
      roleLabel={ROLE_LABEL.estudiante}
      notifications={notifications}
      sections={NAV_BY_ROLE.estudiante}
    >
      {children}
    </AppShell>
  );
}
