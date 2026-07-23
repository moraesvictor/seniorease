"use client";

import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  UpdateAccessibilitySettings,
  type AccessibilitySettings,
} from "@seniorease/domain";
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { HttpProfileRepository } from "../lib/http-profile-repository";

const STORAGE_KEY = "seniorease:accessibility-settings";

export interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => Promise<void>;
  isSaving: boolean;
}

export const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

function applyToDocument(settings: AccessibilitySettings) {
  const root = document.documentElement;
  const fontScaleMap: Record<AccessibilitySettings["fontScale"], string> = {
    small: "1",
    medium: "1.25",
    large: "1.5",
    "extra-large": "2",
  };
  const spacingScaleMap: Record<AccessibilitySettings["spacingScale"], string> = {
    comfortable: "1",
    relaxed: "1.25",
    spacious: "1.5",
  };

  root.style.setProperty("--font-scale", fontScaleMap[settings.fontScale]);
  root.style.setProperty("--spacing-scale", spacingScaleMap[settings.spacingScale]);
  root.dataset.contrast = settings.contrastLevel;
  root.dataset.interfaceMode = settings.interfaceMode;
  root.dataset.reducedMotion = String(settings.reducedMotion);
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial = stored ? (JSON.parse(stored) as AccessibilitySettings) : DEFAULT_ACCESSIBILITY_SETTINGS;
    setSettings(initial);
    applyToDocument(initial);
  }, []);

  const updateSettings = useCallback(
    async (partial: Partial<AccessibilitySettings>) => {
      const next = { ...settings, ...partial };
      setSettings(next);
      applyToDocument(next);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));

      const token = window.localStorage.getItem("seniorease:token");
      if (!token) return; // sem sessão: só persiste localmente

      setIsSaving(true);
      try {
        const useCase = new UpdateAccessibilitySettings(new HttpProfileRepository(token));
        await useCase.execute("me", next);
      } finally {
        setIsSaving(false);
      }
    },
    [settings],
  );

  const value = useMemo(() => ({ settings, updateSettings, isSaving }), [settings, updateSettings, isSaving]);

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}
