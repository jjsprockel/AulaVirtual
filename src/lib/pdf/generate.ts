import "server-only";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { loadSubmissionReview } from "@/lib/results/aggregate";
import { StudentReport } from "@/lib/pdf/student-report";

export interface PdfResult {
  ok: boolean;
  url?: string;
  error?: string;
}

/**
 * c38 — Genera el PDF individual desde servidor, lo guarda en el bucket
 * privado 'pdf-reports' y devuelve una URL firmada temporal. Solo lo invocan
 * el endpoint de profesor/admin tras validar permisos. El estudiante NO puede.
 */
export async function generateStudentPdf(
  submissionId: string,
  generatedBy: string,
): Promise<PdfResult> {
  const review = await loadSubmissionReview(submissionId);
  if (!review) return { ok: false, error: "Entrega no encontrada o sin acceso." };

  const buffer = await renderToBuffer(
    React.createElement(StudentReport, { review }),
  );

  const admin = createAdminClient();
  const path = `${submissionId}/${Date.now()}.pdf`;

  const { error: uploadError } = await admin.storage
    .from("pdf-reports")
    .upload(path, buffer, { contentType: "application/pdf", upsert: true });

  if (uploadError) return { ok: false, error: "No se pudo guardar el PDF." };

  await admin.from("pdf_reports").insert({
    submission_id: submissionId,
    generated_by: generatedBy,
    storage_path: path,
  });

  await logAudit({
    actorId: generatedBy,
    action: "pdf_generado",
    entityType: "submissions",
    entityId: submissionId,
  });

  const { data: signed } = await admin.storage
    .from("pdf-reports")
    .createSignedUrl(path, 300); // 5 minutos

  return { ok: true, url: signed?.signedUrl };
}
