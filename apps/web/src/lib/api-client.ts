export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

const WRITE_TIMEOUT_MS = 20_000;
export const WAKE_TIMEOUT_MS = 75_000;

export function timeoutSignal(milliseconds: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), milliseconds);
  return controller.signal;
}

export const UNAUTHORIZED_EVENT = "seniorease:unauthorized";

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

let writes = 0;

export const isWriting = () => writes > 0;

export async function apiFetch<T>(path: string, init?: RequestInit & { token?: string }): Promise<T> {
  const isWrite = (init?.method ?? "GET") !== "GET";
  if (isWrite) writes += 1;
  try {
    return await send<T>(path, init);
  } finally {
    if (isWrite) writes -= 1;
  }
}

async function send<T>(path: string, init?: RequestInit & { token?: string }): Promise<T> {
  const { token, ...rest } = init ?? {};

  const response = await fetch(`${API_URL}${path}`, {
    signal: timeoutSignal((rest.method ?? "GET") === "GET" ? WAKE_TIMEOUT_MS : WRITE_TIMEOUT_MS),
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...rest.headers,
    },
  });

  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: token ?? null }));
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }));
    throw new ApiError(response.status, body.message ?? "Não foi possível completar a ação.", body);
  }

  if (response.status === 204) return undefined as T;

  return response.json() as Promise<T>;
}
