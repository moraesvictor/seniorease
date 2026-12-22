"use client";

import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  GetUserProfile,
  UpdateAccessibilitySettings,
  type AccessibilitySettings,
} from "@seniorease/domain";
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HttpProfileRepository } from "../lib/http-profile-repository";

const STORAGE_KEY = "seniorease:accessibility-settings";

export interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => Promise<void>;
  syncFromAccount: () => Promise<void>;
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
  const localChanges = useRef(0);

  const syncFromAccount = useCallback(async () => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;

    const changesBefore = localChanges.current;
    try {
      const profile = await new GetUserProfile(new HttpProfileRepository(token)).execute("me");
      if (localChanges.current !== changesBefore) return;
      setSettings(profile.accessibilitySettings);
      applyToDocument(profile.accessibilitySettings);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile.accessibilitySettings));
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial = stored ? (JSON.parse(stored) as AccessibilitySettings) : DEFAULT_ACCESSIBILITY_SETTINGS;
    setSettings(initial);
    applyToDocument(initial);
    void syncFromAccount();
  }, [syncFromAccount]);

  const updateSettings = useCallback(
    async (partial: Partial<AccessibilitySettings>) => {
      localChanges.current += 1;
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

  const value = useMemo(() => ({ settings, updateSettings, syncFromAccount, isSaving }), [settings, updateSettings, syncFromAccount, isSaving]);

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}
