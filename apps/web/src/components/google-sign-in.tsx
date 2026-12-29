"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { HourglassIcon } from "@/components/ui/icons";
import { WaitNotice } from "@/components/waiting";
import { apiFetch, timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";
import { isInsideApp } from "@/modules/app-bridge/app-bridge";
import { useInsideApp } from "@/modules/app-bridge/use-inside-app";
import { entryError } from "@/modules/care/entry-error";
import { startSession, takeReturnPath } from "@/modules/care/session";

interface CodeResponse {
  code?: string;
  state?: string;
  error?: string;
}

interface CodeClient {
  requestCode(): void;
}

interface GoogleApi {
  accounts: {
    oauth2: {
      initCodeClient(options: {
        client_id: string;
        scope: string;
        ux_mode: "popup";
        state: string;
        callback: (response: CodeResponse) => void;
        error_callback: (error: { type: string }) => void;
      }): CodeClient;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleApi;
  }
}

const SCRIPT_URL = "https://accounts.google.com/gsi/client";
const GENERIC_ERROR = "Não foi possível entrar com o Google. Tente de novo ou use seu email e senha.";

function loadGoogle(): Promise<GoogleApi> {
  if (window.google) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error("google")));
    script.onerror = () => {
      script.remove();
      reject(new Error("google"));
    };
    document.head.append(script);
  });
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function GoogleSignIn() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const router = useRouter();
  const { syncFromAccount } = useAccessibility();
  const isInside = useInsideApp();
  const google = useRef<GoogleApi | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clientId || isInsideApp()) return;
    loadGoogle().then(
      (api) => {
        google.current = api;
      },
      () => undefined,
    );
  }, [clientId]);

  if (!clientId) return null;
  if (isInside) {
    return (
      <p className="se-muted">
        Se você entra com o Google, abra o SeniorEase no navegador, porque o Google não deixa entrar por dentro de aplicativos.
      </p>
    );
  }

  async function finish(response: CodeResponse, state: string) {
    if (response.error === "access_denied") {
      setIsWaiting(false);
      return;
    }
    if (!response.code || response.state !== state) {
      setError(GENERIC_ERROR);
      setIsWaiting(false);
      return;
    }
    setIsEntering(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/google", {
        method: "POST",
        signal: timeoutSignal(WAKE_TIMEOUT_MS),
        body: JSON.stringify({ code: response.code }),
      });
      startSession(accessToken, "account");
      await syncFromAccount();
      router.push(takeReturnPath());
    } catch (failure) {
      setError(entryError(failure, GENERIC_ERROR));
      setIsEntering(false);
      setIsWaiting(false);
    }
  }

  function handleClick() {
    setError(null);
    if (!google.current) {
      setError(GENERIC_ERROR);
      loadGoogle().then(
        (api) => {
          google.current = api;
        },
        () => undefined,
      );
      return;
    }
    const state = crypto.randomUUID();
    setIsWaiting(true);
    google.current.accounts.oauth2
      .initCodeClient({
        client_id: clientId as string,
        scope: "openid email profile",
        ux_mode: "popup",
        state,
        callback: (response) => void finish(response, state),
        error_callback: ({ type }) => {
          setIsWaiting(false);
          if (type === "popup_failed_to_open") {
            setError("O navegador bloqueou a janela do Google. Permita a janela e tente de novo.");
          } else if (type !== "popup_closed") {
            setError(GENERIC_ERROR);
          }
        },
      })
      .requestCode();
  }

  return (
    <div className="se-social">
      <p className="se-divider">ou</p>
      <button type="button" className="se-google-button" onClick={handleClick} disabled={isWaiting} data-busy={isWaiting || undefined}>
        {isWaiting ? <HourglassIcon /> : <GoogleMark />}
        <span>{isEntering ? "Entrando..." : isWaiting ? "Aguardando o Google..." : "Continuar com o Google"}</span>
      </button>
      {isEntering && <WaitNotice label="Entrando com o Google" />}
      {error && (
        <p role="alert" className="se-alert">
          {error}
        </p>
      )}
    </div>
  );
}
