"use client";

import { GetUserProfile, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { HttpProfileRepository } from "../../lib/http-profile-repository";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;
    const useCase = new GetUserProfile(new HttpProfileRepository(token));
    useCase.execute("me").then(setProfile);
  }, []);

  if (!profile) return <p>Carregando perfil...</p>;

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>Meu Perfil</h1>
      <p>
        <strong>Nome:</strong> {profile.name}
      </p>
      <p>
        <strong>Email:</strong> {profile.email}
      </p>
      <h2>Preferências salvas</h2>
      <ul>
        <li>Tamanho da fonte: {profile.accessibilitySettings.fontScale}</li>
        <li>Contraste: {profile.accessibilitySettings.contrastLevel}</li>
        <li>Modo: {profile.accessibilitySettings.interfaceMode}</li>
        <li>Confirmação extra: {profile.accessibilitySettings.requireExtraConfirmation ? "sim" : "não"}</li>
      </ul>
    </main>
  );
}
