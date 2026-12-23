const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

const TIMEOUT_MS = 20_000;

export function timeoutSignal(milliseconds = TIMEOUT_MS): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), milliseconds);
  return controller.signal;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit & { token?: string }): Promise<T> {
  const { token, ...rest } = init ?? {};

  const response = await fetch(`${API_URL}${path}`, {
    signal: timeoutSignal(),
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...rest.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }));
    throw new ApiError(response.status, body.message ?? "Não foi possível completar a ação.", body);
  }

  if (response.status === 204) return undefined as T;

  return response.json() as Promise<T>;
}
