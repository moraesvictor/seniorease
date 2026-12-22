import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  GetUserProfile,
  UpdateAccessibilitySettings,
  type AccessibilitySettings,
} from "@seniorease/domain";
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HttpProfileRepository } from "../lib/http-profile-repository";
import { computeTokens } from "./tokens";

const STORAGE_KEY = "seniorease:accessibility-settings";
const TOKEN_KEY = "seniorease:token";

export interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  tokens: ReturnType<typeof computeTokens>;
  updateSettings: (partial: Partial<AccessibilitySettings>) => Promise<void>;
  syncFromAccount: () => Promise<void>;
  isSaving: boolean;
}

export const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);
  const localChanges = useRef(0);

  const syncFromAccount = useCallback(async () => {
    const changesBefore = localChanges.current;
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) return;
      const profile = await new GetUserProfile(new HttpProfileRepository(token)).execute("me");
      if (localChanges.current !== changesBefore) return;
      setSettings(profile.accessibilitySettings);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile.accessibilitySettings));
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored) setSettings(JSON.parse(stored));
      return syncFromAccount();
    });
  }, [syncFromAccount]);

  const updateSettings = useCallback(
    async (partial: Partial<AccessibilitySettings>) => {
      localChanges.current += 1;
      const next = { ...settings, ...partial };
      setSettings(next);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));

      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) return; // sem sessão: só persiste localmente no dispositivo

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

  const tokens = useMemo(() => computeTokens(settings), [settings]);
  const value = useMemo(
    () => ({ settings, tokens, updateSettings, syncFromAccount, isSaving }),
    [settings, tokens, updateSettings, syncFromAccount, isSaving],
  );

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}
