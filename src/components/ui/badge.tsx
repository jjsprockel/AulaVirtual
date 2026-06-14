import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "text-foreground",
        draft: "border-transparent bg-status-draft/15 text-status-draft",
        open: "border-transparent bg-status-open/15 text-status-open",
        scheduled: "border-transparent bg-status-scheduled/15 text-status-scheduled",
        closed: "border-transparent bg-status-closed/15 text-status-closed",
        warning: "border-transparent bg-status-warning/20 text-status-warning",
        danger: "border-transparent bg-status-danger/15 text-status-danger",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
