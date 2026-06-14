import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { NAV_BY_ROLE } from "@/config/nav";
import { ROLE_LABEL } from "@/config/constants";
import { loadMyNotifications } from "@/lib/notifications-read";

export default async function TeacherLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { profile } = await requireRole("profesor");
  const notifications = await loadMyNotifications();

  return (
    <AppShell
      fullName={profile.full_name}
      roleLabel={ROLE_LABEL.profesor}
      notifications={notifications}
      sections={NAV_BY_ROLE.profesor}
    >
      {children}
    </AppShell>
  );
}
