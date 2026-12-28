"use client";

import { GetUserProfile, type UserProfile } from "@seniorease/domain";
import { useCallback, useEffect, useState } from "react";
import { HttpProfileRepository } from "@/lib/http-profile-repository";

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;
    setError(null);
    try {
      setProfile(await new GetUserProfile(new HttpProfileRepository(token)).execute("me"));
    } catch {
      setError("Não foi possível carregar seu perfil. Confira a internet e tente de novo.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { profile, error, reload };
}
