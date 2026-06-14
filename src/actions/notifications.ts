"use server";

import { revalidatePath } from "next/cache";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Marca una notificación propia como leída. */
export async function markNotificationRead(id: string): Promise<void> {
  const session = await getSessionProfile();
  if (!session) return;

  const supabase = await createClient();
  // RLS: solo permite actualizar notificaciones propias.
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", session.userId);

  revalidatePath("/", "layout");
}

/** Marca todas las notificaciones propias como leídas. */
export async function markAllNotificationsRead(): Promise<void> {
  const session = await getSessionProfile();
  if (!session) return;

  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", session.userId)
    .eq("is_read", false);

  revalidatePath("/", "layout");
}
