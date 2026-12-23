import type { ReactNode } from "react";
import { FamilyProvider } from "@/modules/care/family/family-context";
import { FamilyShell } from "@/modules/care/family/family-shell";
import "./family.css";

export default function FamilyLayout({ children }: { children: ReactNode }) {
  return (
    <FamilyProvider>
      <FamilyShell>{children}</FamilyShell>
    </FamilyProvider>
  );
}
