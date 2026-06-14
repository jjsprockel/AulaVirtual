import type { Metadata } from "next";
import { Public_Sans, Source_Serif_4 } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
});

export const metadata: Metadata = {
  title: {
    default: "Aula Clínica · ProfundaMente IA",
    template: "%s · Aula Clínica",
  },
  description:
    "Plataforma educativa de razonamiento clínico basada en illness scripts con evaluación formativa automática.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${publicSans.variable} ${sourceSerif.variable} font-sans`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
