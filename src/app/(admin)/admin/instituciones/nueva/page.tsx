import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { InstitutionForm } from "@/components/admin/academic-forms";

export const metadata: Metadata = { title: "Nueva institución" };

export default function NewInstitutionPage() {
  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Nueva institución" />
      <InstitutionForm />
    </div>
  );
}
