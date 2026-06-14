"use client";

import {
  useFieldArray,
  type ArrayPath,
  type Control,
  type FieldValues,
  type UseFormRegisterReturn,
} from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Lista editable de pares {a, b} (p. ej. título/contenido, nombre/resultado). */
export function ItemListField<T extends FieldValues>({
  control,
  name,
  aLabel,
  bLabel,
  addLabel,
  registerPath,
}: {
  control: Control<T>;
  name: ArrayPath<T>;
  aLabel: string;
  bLabel: string;
  addLabel: string;
  registerPath: (index: number, field: "a" | "b") => UseFormRegisterReturn;
}) {
  const { fields, append, remove } = useFieldArray({ control, name });

  return (
    <div className="space-y-3">
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aún no hay elementos. Añade el primero.
        </p>
      ) : null}
      {fields.map((field, index) => (
        <div key={field.id} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_2fr_auto]">
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">{aLabel}</span>
            <Input {...registerPath(index, "a")} />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">{bLabel}</span>
            <Textarea rows={2} {...registerPath(index, "b")} />
          </div>
          <div className="flex items-start pt-5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Eliminar elemento"
              onClick={() => remove(index)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => append({ a: "", b: "" } as never)}
      >
        <Plus aria-hidden="true" />
        {addLabel}
      </Button>
    </div>
  );
}
