import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadResolverData } from "@/lib/student/resolver-data";
import { CaseResolver } from "@/components/student/case-resolver";

export const metadata: Metadata = { title: "Resolver caso" };

export default async function ResolverPage({
  params,
}: {
  params: Promise<{ submissionId: string }>;
}) {
  const { submissionId } = await params;
  const data = await loadResolverData(submissionId);
  if (!data) notFound();
  return <CaseResolver data={data} />;
}
