import "server-only";

/** Escapa un valor para CSV (comillas, comas, saltos de línea). */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n;]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

/** Convierte filas (objetos) a CSV con BOM para acentos en Excel. */
export function toCSV(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "\uFEFF";
  const headers = Object.keys(rows[0]!);
  const lines = [
    headers.join(";"),
    ...rows.map((row) => headers.map((h) => csvCell(row[h])).join(";")),
  ];
  return "\uFEFF" + lines.join("\n");
}

export function toJSON(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

export const CONTENT_TYPE: Record<string, string> = {
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export const EXTENSION: Record<string, string> = {
  csv: "csv",
  json: "json",
  excel: "xlsx",
};
