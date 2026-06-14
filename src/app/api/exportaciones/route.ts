import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { buildDataset, type ExportKind } from "@/lib/exports/datasets";
import { CONTENT_TYPE, EXTENSION, toCSV, toJSON } from "@/lib/exports/serializers";

export const dynamic = "force-dynamic";

const VALID_KINDS: ExportKind[] = [
  "calificaciones_estudiante",
  "calificaciones_dimension",
  "respuestas_completas",
  "retroalimentacion_ia",
  "actividades_completadas",
  "estadisticas_grupo",
  "datos_anonimizados",
];

/**
 * GET /api/exportaciones?activity=ID&kind=...&format=csv|excel|json
 * Profesor (de su curso) o administrador. RLS limita los datos accesibles.
 */
export async function GET(request: NextRequest) {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.profile.role === "estudiante") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const activityId = searchParams.get("activity") ?? "";
  const kind = searchParams.get("kind") as ExportKind | null;
  const formatParam = (searchParams.get("format") ?? "csv").toLowerCase();
  const format = ["csv", "excel", "json"].includes(formatParam) ? formatParam : "csv";

  if (!kind || !VALID_KINDS.includes(kind)) {
    return NextResponse.json({ error: "Tipo de exportación inválido" }, { status: 400 });
  }

  // El profesor solo puede exportar actividades de sus cursos (RLS lo verifica
  // al leer la actividad; si no la ve, no hay datos).
  const supabase = await createClient();
  if (kind === "datos_anonimizados") {
    // La vista anonimizada no filtra por curso, así que solo el administrador
    // puede exportarla (evita filtrar datos de cursos ajenos al profesor).
    if (session.profile.role !== "admin") {
      return NextResponse.json({ error: "Solo el administrador puede exportar datos anonimizados" }, { status: 403 });
    }
  } else {
    const { data: activity } = await supabase
      .from("activities")
      .select("id")
      .eq("id", activityId)
      .maybeSingle();
    if (!activity) {
      return NextResponse.json({ error: "Actividad no encontrada" }, { status: 404 });
    }
  }

  const rows = await buildDataset(kind, activityId);

  // Registrar la exportación.
  const admin = createAdminClient();
  await admin.from("exports").insert({
    requested_by: session.userId,
    kind,
    format,
    filters: { activity_id: activityId || null },
    row_count: rows.length,
    is_anonymized: kind === "datos_anonimizados",
  });
  await logAudit({
    actorId: session.userId,
    action: "exportacion",
    entityType: "exports",
    details: { kind, format, rows: rows.length },
  });

  const filename = `${kind}_${Date.now()}.${EXTENSION[format]}`;

  if (format === "json") {
    return new NextResponse(toJSON(rows), {
      headers: {
        "Content-Type": CONTENT_TYPE.json!,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  if (format === "excel") {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Datos");
    if (rows.length > 0) {
      sheet.columns = Object.keys(rows[0]!).map((key) => ({ header: key, key }));
      sheet.addRows(rows);
      sheet.getRow(1).font = { bold: true };
    }
    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": CONTENT_TYPE.excel!,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  // CSV por defecto.
  return new NextResponse(toCSV(rows), {
    headers: {
      "Content-Type": CONTENT_TYPE.csv!,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
