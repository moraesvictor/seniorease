import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AccessibilityProvider } from "../accessibility/accessibility-provider";
import { APP_DESCRIPTION, BRAND_COLOR } from "../modules/app/identity";
import { AppUpdates } from "../modules/updates/app-updates";
import { InstallCapture } from "../modules/install/install-capture";
import "./globals.css";
import "./person.css";

export const dynamic = "force-dynamic";

const atkinson = localFont({
  src: "../../public/fonts/atkinson-hyperlegible-next.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "SeniorEase",
  description: APP_DESCRIPTION,
  applicationName: "SeniorEase",
  appleWebApp: { capable: true, title: "SeniorEase", statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = { themeColor: BRAND_COLOR, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={atkinson.variable}>
      <body>
        <InstallCapture />
        <AccessibilityProvider>{children}</AccessibilityProvider>
        <AppUpdates />
      </body>
    </html>
  );
}
