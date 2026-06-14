import "server-only";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createAdminClient } from "@/lib/supabase/admin";

/** Versión de los prompts, versionada EN CÓDIGO (nunca se guarda el prompt). */
export const PROMPT_VERSION = "stage-v1+final-v1";

/** Modelo activo: prioridad variable de entorno, luego system_settings. */
export async function resolveModel(): Promise<string> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  const admin = createAdminClient();
  const { data } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "gemini_model")
    .maybeSingle<{ value: unknown }>();
  const value = data?.value;
  return typeof value === "string" && value ? value : "gemini-2.0-flash";
}

/** Clave de la API: prioridad variable de entorno, luego system_settings. */
async function resolveApiKey(): Promise<string | null> {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const admin = createAdminClient();
  const { data } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "gemini_api_key")
    .maybeSingle<{ value: unknown }>();
  return typeof data?.value === "string" && data.value ? data.value : null;
}

export interface GeminiResult {
  text: string;
  model: string;
  usage: { promptTokens: number | null; outputTokens: number | null };
}

export class GeminiNotConfiguredError extends Error {
  constructor() {
    super("La API de Gemini no está configurada.");
    this.name = "GeminiNotConfiguredError";
  }
}

/**
 * Llamada de bajo nivel a Gemini. Devuelve el texto crudo y métricas de uso.
 * Fuerza salida JSON con responseMimeType. No persiste el prompt.
 */
export async function callGemini(prompt: string): Promise<GeminiResult> {
  const apiKey = await resolveApiKey();
  if (!apiKey) throw new GeminiNotConfiguredError();

  const model = await resolveModel();
  const genAI = new GoogleGenerativeAI(apiKey);
  const client = genAI.getGenerativeModel({
    model,
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  });

  const result = await client.generateContent(prompt);
  const usage = result.response.usageMetadata;

  return {
    text: result.response.text(),
    model,
    usage: {
      promptTokens: usage?.promptTokenCount ?? null,
      outputTokens: usage?.candidatesTokenCount ?? null,
    },
  };
}
