import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { generateStudentPdf } from "@/lib/pdf/generate";

export const dynamic = "force-dynamic";

/**
 * GET /api/pdf/[submissionId]
 * Genera y descarga el PDF individual. El estudiante NO puede (regla 29.15):
 * solo profesor del curso de la entrega o administrador. La verificación de
 * pertenencia la hace la RLS al leer la entrega con la sesión del solicitante.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> },
) {
  const session = await getSessionProfile();
  if (!session || session.profile.status !== "activo") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.profile.role === "estudiante") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { submissionId } = await params;

  // RLS: el profesor solo ve la entrega si es de un curso suyo.
  const supabase = await createClient();
  const { data: submission } = await supabase
    .from("submissions")
    .select("id")
    .eq("id", submissionId)
    .maybeSingle();

  if (!submission) {
    return NextResponse.json({ error: "Entrega no encontrada o sin acceso" }, { status: 404 });
  }

  const result = await generateStudentPdf(submissionId, session.userId);
  if (!result.ok || !result.url) {
    return NextResponse.json({ error: result.error ?? "No se pudo generar el PDF" }, { status: 500 });
  }

  // Redirige a la URL firmada temporal del bucket privado.
  return NextResponse.redirect(result.url);
}
