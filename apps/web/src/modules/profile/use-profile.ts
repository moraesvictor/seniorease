"use client";

import { GetUserProfile, UpdateReminderPreferences, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { HttpProfileRepository } from "@/lib/http-profile-repository";

/** Lógica de dados do Perfil: carrega o perfil e persiste as preferências de lembrete. */
export function useProfile() {
  const { settings } = useAccessibility();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;
    new GetUserProfile(new HttpProfileRepository(token)).execute("me").then(setProfile);
  }, []);

  async function toggleReminder(key: keyof UserProfile["reminderPreferences"]) {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token || !profile) return;

    const next = { ...profile.reminderPreferences, [key]: !profile.reminderPreferences[key] };
    setIsSaving(true);
    try {
      const updated = await new UpdateReminderPreferences(new HttpProfileRepository(token)).execute("me", next);
      setProfile(updated);
      setFeedback("Preferências de lembrete salvas.");
    } finally {
      setIsSaving(false);
    }
  }

  return {
    profile,
    feedback,
    dismissFeedback: () => setFeedback(null),
    reinforcedFeedback: settings.reinforcedFeedback,
    isSaving,
    toggleReminder,
  };
}
