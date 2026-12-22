import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AccessibilityProvider } from "../accessibility/accessibility-provider";
import "./globals.css";

const atkinson = localFont({
  src: "./fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "SeniorEase",
  description: "Plataforma de acessibilidade digital para idosos",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={atkinson.variable}>
      <body>
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </body>
    </html>
  );
}
