"use client";

import * as React from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Brand, StageRail } from "@/components/shared/brand";
import { NotificationBell, type NotificationItem } from "@/components/layout/notification-bell";
import type { NavSection } from "@/config/nav";

interface AppShellProps {
  fullName: string;
  roleLabel: string;
  sections: NavSection[];
  notifications: NotificationItem[];
  children: React.ReactNode;
}

/**
 * Shell de la aplicación autenticada: sidebar en tinta (escritorio y tablet),
 * panel deslizable en móvil y barra superior con el menú de usuario.
 */
export function AppShell({ fullName, roleLabel, sections, notifications, children }: AppShellProps) {
  const [open, setOpen] = React.useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="px-3 pt-2 text-primary-foreground">
        <Brand className="[&>span:first-child]:text-primary-foreground [&>span:last-child]:text-primary-foreground/50" />
        <StageRail active={0} className="mt-3 opacity-80" />
      </div>
      <SidebarNav sections={sections} onNavigate={() => setOpen(false)} />
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar fija ≥ md (computador y tablet) */}
      <aside
        className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto bg-ink md:block"
        aria-label="Barra lateral"
      >
        {sidebarContent}
      </aside>

      {/* Sidebar móvil */}
      {open ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-ink/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 w-64 overflow-y-auto bg-ink shadow-xl">
            <div className="flex justify-end p-2">
              <Button
                variant="ghost"
                size="icon"
                className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                onClick={() => setOpen(false)}
                aria-label="Cerrar menú"
              >
                <X />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Contenido */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background/95 px-4 backdrop-blur">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu />
            </Button>
            <span className={cn("text-sm font-medium text-muted-foreground md:hidden")}>
              Aula Clínica
            </span>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell notifications={notifications} />
            <UserMenu fullName={fullName} roleLabel={roleLabel} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
