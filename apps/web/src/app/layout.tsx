import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AccessibilityProvider } from "../accessibility/accessibility-provider";
import { InstallCapture } from "../modules/install/install-capture";
import "./globals.css";
import "./person.css";

export const dynamic = "force-dynamic";

const atkinson = localFont({
  src: "./fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "SeniorEase",
  description: "Remédios e tarefas do dia organizados em telas simples para pessoas idosas",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={atkinson.variable}>
      <body>
        <InstallCapture />
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </body>
    </html>
  );
}
