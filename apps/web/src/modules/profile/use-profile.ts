"use client";

import { GetUserProfile, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { HttpProfileRepository } from "@/lib/http-profile-repository";

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;
    new GetUserProfile(new HttpProfileRepository(token)).execute("me").then(setProfile);
  }, []);

  return { profile };
}
