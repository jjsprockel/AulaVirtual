"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  BookOpenText,
  CheckCheck,
  CircleAlert,
  ClipboardCheck,
  ClipboardList,
  Clock,
  TrendingDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
}

const ICONS: Record<string, typeof Bell> = {
  actividad_asignada: ClipboardList,
  actividad_por_cerrar: Clock,
  actividad_evaluada: ClipboardCheck,
  curso_asignado: BookOpenText,
  bajo_desempeno: TrendingDown,
  bandera_seguridad: AlertTriangle,
  evaluacion_pendiente: CircleAlert,
};

export function NotificationBell({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const unread = notifications.filter((n) => !n.is_read).length;

  function open(notification: NotificationItem) {
    startTransition(async () => {
      if (!notification.is_read) await markNotificationRead(notification.id);
      if (notification.link_path) router.push(notification.link_path);
      else router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notificaciones${unread > 0 ? `, ${unread} sin leer` : ""}`}>
          <Bell />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-1">
          <DropdownMenuLabel>Notificaciones</DropdownMenuLabel>
          {unread > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await markAllNotificationsRead();
                  router.refresh();
                })
              }
            >
              <CheckCheck aria-hidden="true" />
              Marcar leídas
            </Button>
          ) : null}
        </div>
        <DropdownMenuSeparator />

        {notifications.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No tienes notificaciones.
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {notifications.slice(0, 15).map((n) => {
              const Icon = ICONS[n.type] ?? Bell;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => open(n)}
                  className={cn(
                    "flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent",
                    !n.is_read && "bg-accent/40",
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      n.type === "bandera_seguridad" ? "text-status-danger" : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block", !n.is_read && "font-medium")}>{n.title}</span>
                    {n.body ? (
                      <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                    ) : null}
                  </span>
                  {!n.is_read ? (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
