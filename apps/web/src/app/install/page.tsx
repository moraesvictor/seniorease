import type { Metadata } from "next";
import { InstallGuide } from "@/modules/install/install-guide";

export const metadata: Metadata = { title: "Instalar no celular | SeniorEase" };

export default function InstallPage() {
  return <InstallGuide />;
}
