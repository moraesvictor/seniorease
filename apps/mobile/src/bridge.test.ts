import { eventScript, readMessage, startScript } from "./bridge";

const SITE = "https://seniorease-web.onrender.com";
const read = (message: unknown, sender = SITE) => readMessage(JSON.stringify(message), sender, SITE);

describe("readMessage", () => {
  const session = { type: "session", access: "device", token: "abc.def", personId: "person-1" };

  it("accepts the session of a connected phone", () => {
    expect(read(session)).toEqual(session);
    expect(read(session, `${SITE}/today?x=1`)).toEqual(session);
  });

  it("ignores messages from any other origin", () => {
    for (const sender of ["", "null", "about:blank", "http://seniorease-web.onrender.com", `${SITE}.evil.com`, "https://accounts.google.com"]) {
      expect(read(session, sender)).toBeNull();
    }
  });

  it("ignores a session without a usable token or person", () => {
    expect(read({ ...session, token: "" })).toBeNull();
    expect(read({ ...session, token: "a\r\nb" })).toBeNull();
    expect(read({ ...session, personId: "../other" })).toBeNull();
    expect(read({ type: "session" })).toBeNull();
  });

  it("reads a family account and the end of a session", () => {
    expect(read({ type: "session", access: "account", token: "x" })).toEqual({ type: "session", access: "account" });
    expect(read({ type: "session", access: null })).toEqual({ type: "session", access: null });
  });

  it("ignores unknown or broken messages", () => {
    expect(read({ type: "other" })).toBeNull();
    expect(read(null)).toBeNull();
    expect(readMessage("{", SITE, SITE)).toBeNull();
  });
});

describe("scripts", () => {
  it("announces the app before the page", () => {
    const window: Record<string, unknown> = {};
    new Function("window", startScript("1.0.0"))(window);
    expect(window.SeniorEaseApp).toEqual({ platform: "android", version: "1.0.0" });
  });

  it("sends an event the site can read", () => {
    const details: unknown[] = [];
    const dispatchEvent = (event: { detail: unknown }) => details.push(event.detail);
    class CustomEvent {
      detail: unknown;
      constructor(_name: string, init: { detail: unknown }) {
        this.detail = init.detail;
      }
    }
    const event = { type: "alarm-status", ready: false, problems: ["volume"] } as const;
    new Function("window", "CustomEvent", eventScript({ ...event, problems: [...event.problems] }))({ dispatchEvent }, CustomEvent);
    expect(details).toEqual([event]);
  });
});
