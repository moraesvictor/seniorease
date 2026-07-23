import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccessibilityProvider } from "../accessibility/accessibility-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "SeniorEase",
  description: "Plataforma de acessibilidade digital para idosos",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </body>
    </html>
  );
}
