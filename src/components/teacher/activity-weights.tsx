"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveActivityWeights } from "@/actions/activities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface WeightRow {
  dimension_id: string;
  name: string;
  weight: number;
}

export function ActivityWeights({
  activityId,
  rows,
  editable,
}: {
  activityId: string;
  rows: WeightRow[];
  editable: boolean;
}) {
  const [pending, startTransition] = React.useTransition();
  const form = useForm<{ weights: WeightRow[] }>({ defaultValues: { weights: rows } });

  function onSubmit(values: { weights: WeightRow[] }) {
    startTransition(async () => {
      const result = await saveActivityWeights({
        activity_id: activityId,
        weights: values.weights.map((w) => ({
          dimension_id: w.dimension_id,
          weight: w.weight,
        })),
      });
      if (result.error) toast.error(result.error);
      if (result.success) toast.success(result.success);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
      <div className="grid gap-2">
        {rows.map((row, i) => (
          <div
            key={row.dimension_id}
            className="grid grid-cols-[1fr_6rem] items-center gap-3 text-sm"
          >
            <span>{row.name}</span>
            <Input
              type="number"
              step="0.5"
              min="0"
              disabled={!editable}
              aria-label={`Peso de ${row.name}`}
              {...form.register(`weights.${i}.weight`, { valueAsNumber: true })}
            />
          </div>
        ))}
      </div>
      {editable ? (
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          Guardar pesos
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">
          Los pesos se bloquean cuando la actividad deja de estar en borrador.
        </p>
      )}
    </form>
  );
}
