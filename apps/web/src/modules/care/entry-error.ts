import { ApiError } from "@/lib/api-client";

export function entryError(failure: unknown, fallback: string) {
  if (!(failure instanceof ApiError)) {
    return navigator.onLine
      ? "Não foi possível conectar ao SeniorEase. Confira a internet e tente de novo em alguns minutos."
      : "Este aparelho está sem internet. Confira a conexão e tente de novo.";
  }
  if (failure.status >= 500) return "O SeniorEase está com um problema agora. Tente de novo em alguns minutos.";
  if (failure.status === 401) return fallback;
  const message = (failure.body as { message?: string | string[] } | undefined)?.message;
  return (Array.isArray(message) ? message[0] : message) || fallback;
}
