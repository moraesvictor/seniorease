const { AsyncLocalStorage } = require("node:async_hooks");
const http = require("node:http");
const { createRequire } = require("node:module");
const path = require("node:path");

const RealDate = Date;
const offsets = new AsyncLocalStorage();

class ShiftedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(ShiftedDate.now());
    else super(...args);
  }

  static now() {
    return RealDate.now() + (offsets.getStore() ?? 0);
  }

  static [Symbol.hasInstance](value) {
    return value instanceof RealDate;
  }
}

globalThis.Date = ShiftedDate;

const emit = http.Server.prototype.emit;
http.Server.prototype.emit = function emitWithClock(event, ...args) {
  if (event !== "request") return emit.call(this, event, ...args);
  const offset = Number(args[0].headers["x-e2e-clock"]);
  return offsets.run(Number.isFinite(offset) ? offset : 0, () => emit.call(this, event, ...args));
};

const fromApi = createRequire(path.resolve(process.cwd(), "package.json"));
const { OAuth2Client } = fromApi("google-auth-library");

OAuth2Client.prototype.getToken = async function getToken(code) {
  if (!code.startsWith("fake.")) throw new Error("invalid_grant");
  return { tokens: { id_token: code.slice("fake.".length) } };
};

OAuth2Client.prototype.verifyIdToken = async function verifyIdToken({ idToken }) {
  const payload = JSON.parse(Buffer.from(idToken, "base64url").toString());
  return { getPayload: () => payload };
};
