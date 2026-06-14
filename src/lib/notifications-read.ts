import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/components/layout/notification-bell";

/** Carga las notificaciones del usuario actual (RLS: solo las propias). */
export async function loadMyNotifications(): Promise<NotificationItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, link_path, is_read, created_at")
    .order("created_at", { ascending: false })
    .limit(30)
    .returns<NotificationItem[]>();
  return data ?? [];
}
