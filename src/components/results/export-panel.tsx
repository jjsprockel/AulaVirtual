"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const KINDS: Array<{ kind: string; label: string }> = [
  { kind: "calificaciones_estudiante", label: "Calificaciones por estudiante" },
  { kind: "calificaciones_dimension", label: "Calificaciones por dimensión" },
  { kind: "respuestas_completas", label: "Respuestas completas" },
  { kind: "retroalimentacion_ia", label: "Retroalimentación de IA" },
  { kind: "estadisticas_grupo", label: "Estadísticas por grupo" },
];

/** Descarga directa en el formato elegido. */
export function ExportPanel({ activityId }: { activityId: string }) {
  const url = (kind: string, format: string) =>
    `/api/exportaciones?activity=${activityId}&kind=${kind}&format=${format}`;

  return (
    <div className="space-y-3">
      {KINDS.map((item) => (
        <div
          key={item.kind}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
        >
          <span className="text-sm font-medium">{item.label}</span>
          <div className="flex gap-1.5">
            {["csv", "excel", "json"].map((format) => (
              <Button key={format} asChild variant="outline" size="sm">
                <a href={url(item.kind, format)} download>
                  <Download aria-hidden="true" />
                  {format.toUpperCase()}
                </a>
              </Button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
