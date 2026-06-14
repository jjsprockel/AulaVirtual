"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";

/** Radar de promedio (1–4) por dimensión. */
export function DimensionRadar({
  data,
}: {
  data: Array<{ dimension: string; promedio: number }>;
}) {
  if (data.length < 3) return null;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fontSize: 10, fill: "#6b7280" }}
          />
          <Radar
            dataKey="promedio"
            stroke="#0f766e"
            fill="#0f766e"
            fillOpacity={0.25}
            dot
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
