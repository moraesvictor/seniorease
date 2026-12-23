import type { AccessibilitySettings } from "./accessibility-settings";

export interface ReminderPreferences {
  enabled: boolean;
  /** Linguagem sempre simples e direta — nunca jargão técnico ("push", "notificação"). */
  dailySummary: boolean;
  beforeEachStep: boolean;
}

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  enabled: true,
  dailySummary: true,
  beforeEachStep: false,
};

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  hasPassword: boolean;
  accessibilitySettings: AccessibilitySettings;
  reminderPreferences: ReminderPreferences;
  createdAt: Date;
}
