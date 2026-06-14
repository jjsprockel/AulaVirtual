import "server-only";
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { SubmissionReview } from "@/lib/results/aggregate";
import { LEVEL_LABEL_ES } from "@/types/evaluation";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1f2937", lineHeight: 1.4 },
  header: { borderBottom: "2 solid #0f766e", paddingBottom: 8, marginBottom: 16 },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0f766e" },
  subtitle: { fontSize: 9, color: "#6b7280", marginTop: 2 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 8, gap: 2 },
  metaItem: { width: "50%", marginBottom: 2 },
  metaLabel: { fontFamily: "Helvetica-Bold" },
  sectionTitle: {
    fontSize: 12, fontFamily: "Helvetica-Bold", color: "#0f766e",
    marginTop: 16, marginBottom: 6, borderBottom: "1 solid #e5e7eb", paddingBottom: 3,
  },
  scoreBox: { flexDirection: "row", alignItems: "flex-end", gap: 16, marginBottom: 8 },
  bigScore: { fontSize: 28, fontFamily: "Helvetica-Bold", color: "#0f766e" },
  table: { marginTop: 6 },
  tr: { flexDirection: "row", borderBottom: "1 solid #f3f4f6", paddingVertical: 3 },
  thRow: { flexDirection: "row", borderBottom: "1 solid #9ca3af", paddingBottom: 3 },
  th: { fontFamily: "Helvetica-Bold", fontSize: 9 },
  cellDim: { width: "55%" },
  cellLevel: { width: "25%" },
  cellScore: { width: "20%", textAlign: "right" },
  stage: { marginTop: 10, padding: 8, backgroundColor: "#f9fafb", borderRadius: 4 },
  stageTitle: { fontFamily: "Helvetica-Bold", marginBottom: 3 },
  label: { fontFamily: "Helvetica-Bold", marginTop: 4 },
  flag: { color: "#b91c1c", fontFamily: "Helvetica-Bold", marginTop: 4 },
  listItem: { marginLeft: 8 },
  footer: {
    position: "absolute", bottom: 24, left: 40, right: 40,
    fontSize: 7, color: "#9ca3af", textAlign: "center",
    borderTop: "1 solid #e5e7eb", paddingTop: 6,
  },
});

const lvl = (level: string) => LEVEL_LABEL_ES[level] ?? level;

export function StudentReport({ review }: { review: SubmissionReview }) {
  const date = review.submittedAt
    ? format(new Date(review.submittedAt), "d 'de' MMMM 'de' yyyy", { locale: es })
    : "—";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Informe individual de razonamiento clínico</Text>
          <Text style={styles.subtitle}>Aula Clínica · ProfundaMente IA</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaItem}>
              <Text style={styles.metaLabel}>Estudiante: </Text>{review.studentName}
            </Text>
            <Text style={styles.metaItem}>
              <Text style={styles.metaLabel}>Curso: </Text>{review.courseName}
            </Text>
            <Text style={styles.metaItem}>
              <Text style={styles.metaLabel}>Actividad: </Text>{review.activityName}
            </Text>
            <Text style={styles.metaItem}>
              <Text style={styles.metaLabel}>Caso: </Text>{review.caseTitle}
            </Text>
            <Text style={styles.metaItem}>
              <Text style={styles.metaLabel}>Fecha de entrega: </Text>{date}
            </Text>
          </View>
        </View>

        {review.final ? (
          <>
            <Text style={styles.sectionTitle}>Evaluación final</Text>
            <View style={styles.scoreBox}>
              <Text style={styles.bigScore}>{Math.round(review.final.finalPercentage)}%</Text>
              <View>
                <Text>Nivel global: {lvl(review.final.globalLevel)}</Text>
                <Text>Puntaje: {review.final.finalScore} / 4</Text>
              </View>
            </View>
            {review.final.studentFeedback ? <Text>{review.final.studentFeedback}</Text> : null}

            <Text style={styles.sectionTitle}>Desempeño por dimensión</Text>
            <View style={styles.table}>
              <View style={styles.thRow}>
                <Text style={[styles.th, styles.cellDim]}>Dimensión</Text>
                <Text style={[styles.th, styles.cellLevel]}>Nivel</Text>
                <Text style={[styles.th, styles.cellScore]}>Puntaje</Text>
              </View>
              {review.final.dimensionSummary.map((d, i) => (
                <View style={styles.tr} key={i}>
                  <Text style={styles.cellDim}>{d.dimension_name}</Text>
                  <Text style={styles.cellLevel}>{lvl(d.level)}</Text>
                  <Text style={styles.cellScore}>{Number(d.weighted_score).toFixed(2)}</Text>
                </View>
              ))}
            </View>

            {review.final.mainStrengths.length > 0 ? (
              <>
                <Text style={styles.label}>Fortalezas principales</Text>
                {review.final.mainStrengths.map((s, i) => (
                  <Text key={i} style={styles.listItem}>• {s}</Text>
                ))}
              </>
            ) : null}
            {review.final.priorityImprovementAreas.length > 0 ? (
              <>
                <Text style={styles.label}>Aspectos prioritarios por mejorar</Text>
                {review.final.priorityImprovementAreas.map((s, i) => (
                  <Text key={i} style={styles.listItem}>• {s}</Text>
                ))}
              </>
            ) : null}
            {review.final.studyRecommendations.length > 0 ? (
              <>
                <Text style={styles.label}>Recomendaciones de estudio</Text>
                {review.final.studyRecommendations.map((s, i) => (
                  <Text key={i} style={styles.listItem}>• {s}</Text>
                ))}
              </>
            ) : null}
            {review.final.teacherRecommendation ? (
              <>
                <Text style={styles.label}>Recomendación para el profesor</Text>
                <Text>{review.final.teacherRecommendation}</Text>
              </>
            ) : null}
          </>
        ) : (
          <Text style={styles.sectionTitle}>La evaluación final aún no está disponible.</Text>
        )}

        <Text style={styles.sectionTitle}>Respuestas y retroalimentación por etapa</Text>
        {review.stages
          .filter((s) => s.responseText || s.evaluation)
          .map((s) => (
            <View key={s.order} style={styles.stage} wrap={false}>
              <Text style={styles.stageTitle}>
                Etapa {s.order} · {s.title}
                {s.evaluation ? `  —  ${s.evaluation.score}/4 (${lvl(String(s.evaluation.level))})` : ""}
              </Text>
              {s.responseText ? (
                <>
                  <Text style={styles.label}>Respuesta del estudiante</Text>
                  <Text>{s.responseText}</Text>
                </>
              ) : null}
              {s.evaluation?.formative_feedback ? (
                <>
                  <Text style={styles.label}>Retroalimentación</Text>
                  <Text>{s.evaluation.formative_feedback}</Text>
                </>
              ) : null}
              {(s.evaluation?.safety_flags?.length ?? 0) > 0 ? (
                <Text style={styles.flag}>
                  Seguridad clínica: {s.evaluation!.safety_flags.join("; ")}
                </Text>
              ) : null}
            </View>
          ))}

        <Text style={styles.footer} fixed>
          Aula Clínica · ProfundaMente IA — Documento generado automáticamente. Los casos son ficticios.
        </Text>
      </Page>
    </Document>
  );
}
