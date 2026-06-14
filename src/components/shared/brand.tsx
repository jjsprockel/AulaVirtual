import { cn } from "@/lib/utils";
import { APP_NAME, APP_TAGLINE } from "@/config/constants";

/** Marca textual con el riel de etapas como firma visual. */
export function Brand({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span
        className="font-[family-name:var(--font-display)] text-lg font-semibold leading-none tracking-tight"
      >
        {APP_NAME}
      </span>
      {!compact && (
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {APP_TAGLINE}
        </span>
      )}
    </div>
  );
}

/** Riel de 15 etapas: firma visual de la plataforma. */
export function StageRail({
  active = 0,
  className,
}: {
  active?: number;
  className?: string;
}) {
  return (
    <div className={cn("stage-rail", className)} aria-hidden="true">
      {Array.from({ length: 15 }).map((_, i) => (
        <span key={i} data-on={i < active} />
      ))}
    </div>
  );
}
