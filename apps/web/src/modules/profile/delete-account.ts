import { ApiError, apiFetch } from "@/lib/api-client";

export interface PersonInNeed {
  personId: string;
  name: string;
}

export type AccountProof = { password: string } | { email: string };

export function deleteAccount(proof: AccountProof) {
  return apiFetch<void>("/profile", {
    method: "DELETE",
    token: window.localStorage.getItem("seniorease:token") ?? undefined,
    body: JSON.stringify(proof),
  });
}

export function peopleInNeed(failure: unknown): PersonInNeed[] {
  if (!(failure instanceof ApiError) || failure.status !== 409) return [];
  return (failure.body as { people?: PersonInNeed[] } | undefined)?.people ?? [];
}
