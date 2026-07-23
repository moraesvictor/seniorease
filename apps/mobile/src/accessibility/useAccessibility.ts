import { useContext } from "react";
import { AccessibilityContext } from "./AccessibilityProvider";

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error("useAccessibility precisa ser usado dentro de <AccessibilityProvider>.");
  }
  return context;
}
