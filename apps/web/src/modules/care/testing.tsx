import type { CareDay, CareMember, CareOverview, Dose } from "@seniorease/domain";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import { CareContext, type CareContextValue } from "./care-provider";

export const ana: CareMember = {
  id: "member-ana",
  userId: "ana",
  name: "Ana Souza",
  relationship: "filha",
  role: "responsible",
  position: 0,
  delayMinutes: 15,
};

export const plants = {
  id: "t1",
  ownerId: "lucia",
  title: "Regar as plantas",
  status: "pending",
  reminderAt: null,
  createdAt: "2026-12-20T11:00:00.000Z",
  completedAt: null,
  steps: [{ id: "s1", order: 0, instruction: "Encher o regador", completedAt: null }],
};

export function makeOverview(partial: Partial<CareOverview> = {}): CareOverview {
  return {
    personId: "lucia",
    name: "Lúcia Souza",
    access: "device",
    managed: true,
    network: [ana],
    caringFor: [],
    ...partial,
  };
}

export function makeDose(partial: Partial<Dose> = {}): Dose {
  return {
    medicationId: "pressao",
    scheduledFor: "2026-12-22T11:00:00.000Z",
    name: "Remédio da pressão",
    instructions: "1 comprimido, com água",
    time: "08:00",
    timeZone: "America/Sao_Paulo",
    status: "now",
    confirmedBy: null,
    claimedBy: null,
    snooze: null,
    ...partial,
  };
}

export function makeDay(doses: Dose[], fromYesterday: Dose[] = []): CareDay {
  return { personId: "lucia", date: "2026-12-22", timeZone: "America/Sao_Paulo", doses, fromYesterday };
}

export function renderWithCare(page: ReactElement, partial: Partial<CareContextValue> = {}) {
  const care: CareContextValue = {
    overview: makeOverview(),
    access: "device",
    isUnlinked: false,
    error: null,
    refresh: vi.fn().mockResolvedValue(undefined),
    ...partial,
  };
  render(
    <AccessibilityProvider>
      <CareContext.Provider value={care}>{page}</CareContext.Provider>
    </AccessibilityProvider>,
  );
  return care;
}

export function mockApi(routes: Record<string, unknown>) {
  const calls: { route: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const route = `${init?.method ?? "GET"} ${new URL(url).pathname}`;
      calls.push({ route, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const answer = typeof routes[route] === "function" ? await routes[route](init) : routes[route];
      if (answer instanceof Response) return answer.clone();
      if (answer === undefined) return new Response(JSON.stringify({ message: "Não encontrado." }), { status: 404 });
      return new Response(JSON.stringify(answer));
    }),
  );
  return calls;
}
