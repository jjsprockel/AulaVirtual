import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createCase } from "@/actions/cases";
import { FICTIONAL_WARNING, LEVEL_LABEL } from "@/config/stages";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";

export const metadata: Metadata = { title: "Nuevo caso clínico" };

interface ScriptOption {
  illness_script_id: string;
  name: string;
  formation_level: "semiologia" | "medicina_interna";
  version: number;
}

export default async function NewCasePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data: versions } = await supabase
    .from("illness_script_versions")
    .select("illness_script_id, name, formation_level, version")
    .eq("is_published", true)
    .order("version", { ascending: false })
    .returns<ScriptOption[]>();

  // Última versión publicada por script.
  const seen = new Set<string>();
  const scripts = (versions ?? []).filter((v) => {
    if (seen.has(v.illness_script_id)) return false;
    seen.add(v.illness_script_id);
    return true;
  });

  async function create(formData: FormData) {
    "use server";
    const scriptId = String(formData.get("script") ?? "");
    if (scriptId) await createCase(scriptId);
  }

  return (
    <div className="max-w-xl space-y-6">
      <PageHeader
        title="Nuevo caso clínico"
        description="Selecciona el illness script publicado al que pertenecerá el caso. Las 15 etapas fijas se crearán automáticamente."
      />

      <Alert>
        <AlertTriangle aria-hidden="true" />
        <AlertTitle>Casos ficticios</AlertTitle>
        <AlertDescription>{FICTIONAL_WARNING}</AlertDescription>
      </Alert>

      {error === "script-sin-publicar" ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertDescription>
            Ese illness script no tiene una versión publicada. Publícalo primero.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Illness script asociado</CardTitle>
          <CardDescription>
            Solo aparecen scripts con al menos una versión publicada.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {scripts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay illness scripts publicados todavía. Publica uno desde la
              biblioteca para poder crear casos.
            </p>
          ) : (
            <form action={create} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="script">Illness script</Label>
                <Select id="script" name="script" required>
                  <option value="">Selecciona…</option>
                  {scripts.map((s) => (
                    <option key={s.illness_script_id} value={s.illness_script_id}>
                      {s.name} · {LEVEL_LABEL[s.formation_level]} (v{s.version})
                    </option>
                  ))}
                </Select>
              </div>
              <SubmitButton>Crear caso y abrir el asistente</SubmitButton>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
