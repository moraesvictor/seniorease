import { useContext } from "react";
import { AccessibilityContext } from "./accessibility-provider";

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error("useAccessibility precisa ser usado dentro de <AccessibilityProvider>.");
  }
  return context;
}
