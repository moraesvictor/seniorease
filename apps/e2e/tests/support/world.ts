import { randomInt, randomUUID } from "node:crypto";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type {
  CareAlarms,
  CareDay,
  CaredPerson,
  CareHistoryPage,
  CareMember,
  CareRole,
  CreatedCode,
  Dose,
  Medication,
  MedicationInput,
  PairDeviceResult,
  Task,
} from "@seniorease/domain";
import { Client } from "pg";

export const WEB_URL = process.env.E2E_WEB_URL!;
export const API_URL = process.env.E2E_API_URL!;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1280, height: 800 };

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const PASSWORD = "senha-ficticia";

interface Reply<T> {
  status: number;
  body: T;
}

interface PhoneOptions {
  viewport?: { width: number; height: number };
  timezoneId?: string;
  path?: string;
  userAgent?: string;
  prepare?: () => void;
  inApp?: boolean;
}

export interface AppMessage {
  type: string;
  access?: string | null;
  token?: string;
  personId?: string;
}

export class World {
  private offset: number;
  private readonly contexts: BrowserContext[] = [];
  private readonly crashes: string[] = [];
  private readonly messages = new Map<Page, AppMessage[]>();
  readonly address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

  constructor(
    private readonly browser: Browser,
    startAt: string,
  ) {
    this.offset = Date.parse(startAt) - Date.now();
  }

  now() {
    return Date.now() + this.offset;
  }

  headers(at?: string) {
    const offset = at ? Date.parse(at) - Date.now() : this.offset;
    return { "x-e2e-clock": String(offset), "x-forwarded-for": this.address };
  }

  async travel(milliseconds: number) {
    this.offset += milliseconds;
    await Promise.all(this.contexts.map((context) => context.setExtraHTTPHeaders(this.headers())));
    await Promise.all(this.contexts.map((context) => context.clock.fastForward(milliseconds)));
  }

  async travelTo(instant: string) {
    await this.travel(Date.parse(instant) - this.now());
  }

  async open(session: Session | null, options: PhoneOptions = {}) {
    const {
      viewport = PHONE,
      timezoneId = "America/Sao_Paulo",
      path = session?.home ?? "/",
      userAgent,
      prepare,
      inApp = false,
    } = options;
    const context = await this.browser.newContext({
      viewport,
      userAgent,
      timezoneId,
      locale: "pt-BR",
      reducedMotion: "reduce",
      permissions: ["clipboard-read", "clipboard-write"],
      extraHTTPHeaders: this.headers(),
      storageState: { cookies: [], origins: session ? [{ origin: WEB_URL, localStorage: session.storage() }] : [] },
    });
    this.contexts.push(context);
    await context.clock.install({ time: this.now() });
    if (prepare) await context.addInitScript(prepare);
    const page = await context.newPage();
    if (inApp) await this.connectApp(page);
    page.on("pageerror", (error) => this.crashes.push(String(error)));
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) this.crashes.push(message.text());
    });
    await page.goto(path);
    return page;
  }

  private async connectApp(page: Page) {
    const messages: AppMessage[] = [];
    this.messages.set(page, messages);
    await page.exposeFunction("receiveInApp", (message: string) => void messages.push(JSON.parse(message)));
    await page.addInitScript(() => {
      const { receiveInApp } = window as unknown as { receiveInApp: (message: string) => void };
      Object.assign(window, {
        SeniorEaseApp: { platform: "android", version: "1.0.0" },
        ReactNativeWebView: { postMessage: receiveInApp },
      });
    });
  }

  sentToApp(page: Page) {
    return this.messages.get(page) ?? [];
  }

  async sendFromApp(page: Page, detail: object) {
    await page.evaluate((message) => window.dispatchEvent(new CustomEvent("seniorease:app", { detail: message })), detail);
  }

  async account(name: string) {
    const email = `${randomUUID()}@example.com`;
    const visitor = new Session(this, null, "account");
    const { accessToken } = await visitor.ok<{ accessToken: string }>("POST", "/auth/register", {
      name,
      email,
      password: PASSWORD,
    });
    return new Account(this, accessToken, name, email, PASSWORD);
  }

  async family(personName = "Lúcia", caretakerName = "Ana") {
    const ana = await this.account(caretakerName);
    return { ana, lucia: await ana.addPerson(personName) };
  }

  async sql(text: string, values: unknown[] = []) {
    const client = new Client({ connectionString: process.env.E2E_DATABASE_URL });
    await client.connect();
    try {
      return (await client.query(text, values)).rows as Record<string, unknown>[];
    } finally {
      await client.end();
    }
  }

  async close() {
    await Promise.all(this.contexts.map((context) => context.close()));
    expect(this.crashes, "erros de JavaScript nas telas").toEqual([]);
  }
}

export class Session {
  constructor(
    protected readonly world: World,
    readonly token: string | null,
    readonly access: "account" | "device",
  ) {}

  get home() {
    return this.access === "device" ? "/today" : "/family";
  }

  storage() {
    return [
      { name: "seniorease:token", value: this.token ?? "" },
      { name: "seniorease:access", value: this.access },
    ];
  }

  async send<T = { message: string | string[] }>(
    method: string,
    path: string,
    body?: unknown,
    at?: string,
  ): Promise<Reply<T>> {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...this.world.headers(at),
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
  }

  async ok<T>(method: string, path: string, body?: unknown, at?: string): Promise<T> {
    const reply = await this.send<T>(method, path, body, at);
    expect(reply.status, `${method} ${path}: ${JSON.stringify(reply.body)}`).toBeLessThan(300);
    return reply.body;
  }

  day(person: Person, date?: string) {
    return this.ok<CareDay>("GET", `${person.path}/day${date ? `?date=${date}` : ""}`);
  }

  alarms(person: Person, days?: number | string) {
    return this.send<CareAlarms>("GET", `${person.path}/alarms${days === undefined ? "" : `?days=${days}`}`);
  }

  taken(person: Person, { medicationId, scheduledFor }: Pick<Dose, "medicationId" | "scheduledFor">, takenAt: string) {
    return this.send<CareDay>("POST", `${person.path}/doses/confirm`, { medicationId, scheduledFor, takenAt });
  }

  dose(action: "confirm" | "undo" | "snooze" | "claim", person: Person, dose: Pick<Dose, "medicationId" | "scheduledFor">) {
    const { medicationId, scheduledFor } = dose;
    return this.send<CareDay>("POST", `${person.path}/doses/${action}`, { medicationId, scheduledFor });
  }

  history(person: Person, cursor?: string) {
    return this.ok<CareHistoryPage>("GET", `${person.path}/history${cursor ? `?cursor=${cursor}` : ""}`);
  }

  network(person: Person) {
    return this.ok<CareMember[]>("GET", `${person.path}/network`);
  }
}

export class Account extends Session {
  constructor(
    world: World,
    token: string,
    readonly name: string,
    readonly email: string,
    readonly password: string,
  ) {
    super(world, token, "account");
  }

  async addPerson(name: string) {
    const { personId } = await this.ok<CaredPerson>("POST", "/care/people", {
      name,
      relationship: "Filha",
      consentConfirmed: true,
    });
    return new Person(this.world, this, personId, name);
  }

  async invite(person: Person, role: CareRole = "supporter", relationship = "Neta") {
    return this.ok<CreatedCode>("POST", "/care/invites", { personId: person.id, role, relationship });
  }

  async join(caretaker: Account, person: Person, role: CareRole = "supporter") {
    const { code } = await caretaker.invite(person, role);
    await this.ok("POST", "/care/invites/accept", { code });
    return this;
  }
}

export class Person {
  readonly path: string;

  constructor(
    private readonly world: World,
    private readonly caretaker: Account,
    readonly id: string,
    readonly name: string,
  ) {
    this.path = `/care/people/${id}`;
  }

  async pairingCode() {
    return (await this.caretaker.ok<CreatedCode>("POST", `${this.path}/devices/pairing`)).code;
  }

  async phone() {
    const visitor = new Session(this.world, null, "device");
    const { accessToken } = await visitor.ok<PairDeviceResult>("POST", "/care/devices/pair", {
      code: await this.pairingCode(),
    });
    return new Session(this.world, accessToken, "device");
  }

  medication(input: Partial<MedicationInput> = {}, since = "2027-03-10T00:00:00-03:00") {
    const medication = { name: "Losartana", instructions: "1 comprimido", times: ["10:00"], weekdays: EVERY_DAY, ...input };
    return this.caretaker.ok<Medication>("POST", `${this.path}/medications`, medication, since);
  }

  activity(title: string, stepInstructions: string[], reminderAt?: string) {
    return this.caretaker.ok<Task>("POST", `${this.path}/tasks`, { title, stepInstructions, reminderAt });
  }
}

export async function settled(page: Page) {
  await expect(page.locator("[data-waiting]")).toHaveCount(0);
  await expect(page.getByText(/^Carregando/)).toHaveCount(0);
}
