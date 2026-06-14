import Link from "next/link";
import { ArrowRight, BookOpenText, BrainCircuit, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand, StageRail } from "@/components/shared/brand";

const STEPS = [
  {
    icon: BookOpenText,
    title: "Casos por etapas",
    text: "La información clínica se revela de forma progresiva, como en la consulta real: primero el motivo, después los hallazgos.",
  },
  {
    icon: BrainCircuit,
    title: "Razonamiento guiado",
    text: "Quince etapas fijas estructuran el razonamiento: del problema principal al diagnóstico, sin saltarse la reflexión.",
  },
  {
    icon: MessageSquareText,
    title: "Retroalimentación inmediata",
    text: "Cada respuesta recibe evaluación formativa por dimensiones, con fortalezas, vacíos y una pregunta orientadora.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-6 py-5 md:px-12">
        <Brand compact />
        <Button asChild variant="outline" size="sm">
          <Link href="/login">Iniciar sesión</Link>
        </Button>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-6 pb-16 pt-14 text-center md:pt-24">
          <StageRail active={6} className="mx-auto mb-8 justify-center" />
          <h1 className="text-balance text-4xl font-semibold leading-tight md:text-5xl">
            El razonamiento clínico se aprende etapa por etapa.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-muted-foreground">
            Aula Clínica despliega casos basados en illness scripts que se
            resuelven paso a paso, con evaluación formativa inmediata en cada
            etapa del razonamiento.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link href="/login">
              Entrar a mis cursos
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </section>

        <section className="border-t bg-card">
          <div className="mx-auto grid max-w-5xl gap-10 px-6 py-14 md:grid-cols-3 md:px-12">
            {STEPS.map((step) => (
              <div key={step.title}>
                <div className="mb-3 inline-flex rounded-md bg-accent p-2 text-accent-foreground">
                  <step.icon className="size-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-semibold">{step.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t px-6 py-6 text-center text-xs text-muted-foreground">
        Aula Clínica · ProfundaMente IA. Los casos clínicos de la plataforma son
        ficticios y no contienen datos de pacientes reales. El acceso es
        gestionado por tu institución.
      </footer>
    </div>
  );
}
