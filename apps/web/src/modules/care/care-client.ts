import type {
  CareDay,
  CareHistoryPage,
  CaredPerson,
  CareOverview,
  CareRole,
  CreateCaredPersonInput,
  CreatedCode,
  CreateInviteInput,
  DoseKey,
  InvitePreview,
  Medication,
  MedicationInput,
  PairDeviceResult,
  PairedDevice,
  PairingPreview,
  Task,
} from "@seniorease/domain";
import { apiFetch, timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";

function request<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  return apiFetch<T>(`/care${path}`, {
    method,
    token: window.localStorage.getItem("seniorease:token") ?? undefined,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal && { signal }),
  });
}

const person = (personId: string) => `/people/${encodeURIComponent(personId)}`;

export const careClient = {
  overview: () => request<CareOverview>("/me"),
  createPerson: (input: CreateCaredPersonInput & { attemptId: string }) => request<CaredPerson>("/people", "POST", input),
  changeTimeZone: (personId: string, timeZone: string) =>
    request<CareOverview>(`${person(personId)}/time-zone`, "PATCH", { timeZone }),
  deletePerson: (personId: string) => request<void>(person(personId), "DELETE"),
  createPairingCode: (personId: string) => request<CreatedCode>(`${person(personId)}/devices/pairing`, "POST"),
  previewPairing: (code: string) => request<PairingPreview>("/devices/pair/preview", "POST", { code }, timeoutSignal(WAKE_TIMEOUT_MS)),
  pairDevice: (code: string, attemptId: string) => request<PairDeviceResult>("/devices/pair", "POST", { code, attemptId }, timeoutSignal(WAKE_TIMEOUT_MS)),
  devices: (personId: string) => request<PairedDevice[]>(`${person(personId)}/devices`),
  removeDevice: (personId: string, deviceId: string) =>
    request<void>(`${person(personId)}/devices/${deviceId}`, "DELETE"),
  createInvite: (input: CreateInviteInput) => request<CreatedCode>("/invites", "POST", input),
  previewInvite: (code: string) => request<InvitePreview>("/invites/preview", "POST", { code }, timeoutSignal(WAKE_TIMEOUT_MS)),
  acceptInvite: (code: string) => request<CareOverview>("/invites/accept", "POST", { code }, timeoutSignal(WAKE_TIMEOUT_MS)),
  network: (personId: string) => request<CareOverview["network"]>(`${person(personId)}/network`),
  reorderNetwork: (personId: string, memberIds: string[]) =>
    request<CareOverview["network"]>(`${person(personId)}/network`, "PATCH", { memberIds }),
  updateMember: (personId: string, memberId: string, input: { delayMinutes?: number; role?: CareRole }) =>
    request<CareOverview["network"]>(`${person(personId)}/members/${memberId}`, "PATCH", input),
  removeMember: (personId: string, memberId: string) =>
    request<void>(`${person(personId)}/members/${memberId}`, "DELETE"),
  medications: (personId: string) => request<Medication[]>(`${person(personId)}/medications`),
  createMedication: (personId: string, input: MedicationInput & { attemptId: string }) =>
    request<Medication>(`${person(personId)}/medications`, "POST", input),
  updateMedication: (personId: string, medicationId: string, input: MedicationInput) =>
    request<Medication>(`${person(personId)}/medications/${medicationId}`, "PUT", input),
  removeMedication: (personId: string, medicationId: string) =>
    request<void>(`${person(personId)}/medications/${medicationId}`, "DELETE"),
  day: (personId: string, date?: string, signal?: AbortSignal) =>
    request<CareDay>(`${person(personId)}/day${date ? `?date=${encodeURIComponent(date)}` : ""}`, "GET", undefined, signal),
  confirmDose: (personId: string, dose: DoseKey) =>
    request<CareDay>(`${person(personId)}/doses/confirm`, "POST", dose),
  undoDose: (personId: string, dose: DoseKey) => request<CareDay>(`${person(personId)}/doses/undo`, "POST", dose),
  claimDose: (personId: string, dose: DoseKey) => request<CareDay>(`${person(personId)}/doses/claim`, "POST", dose),
  snoozeDose: (personId: string, dose: DoseKey) => request<CareDay>(`${person(personId)}/doses/snooze`, "POST", dose),
  history: (personId: string, cursor?: string) =>
    request<CareHistoryPage>(`${person(personId)}/history${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`),
  tasks: (personId: string) => request<Task[]>(`${person(personId)}/tasks`),
  createTask: (personId: string, input: { title: string; stepInstructions: string[]; reminderAt?: string; attemptId: string }) =>
    request<Task>(`${person(personId)}/tasks`, "POST", input),
  removeTask: (personId: string, taskId: string) => request<void>(`${person(personId)}/tasks/${taskId}`, "DELETE"),
};
