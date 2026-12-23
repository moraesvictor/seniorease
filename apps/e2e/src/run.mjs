import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { connect } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const packageDir = path.resolve(here, "..");
const root = path.resolve(packageDir, "../..");
const apiDir = path.join(root, "apps/api");
const webDir = path.join(root, "apps/web");
const logDir = path.join(packageDir, "server-logs");

const DB_PORT = 55450;
const API_PORT = 43350;
const WEB_PORT = 43150;
const CONTAINER = "seniorease-e2e-db";
const HOST = "127.0.0.1";
const LOCAL_HOSTS = [HOST, "localhost"];

const databaseUrl =
  process.env.E2E_DATABASE_URL ?? `postgresql://seniorease:seniorease@${HOST}:${DB_PORT}/seniorease_e2e?schema=public`;
const apiUrl = `http://${HOST}:${API_PORT}`;
const webUrl = `http://${HOST}:${WEB_PORT}`;
const googleClientId = "e2e-client";

if (!LOCAL_HOSTS.includes(new URL(databaseUrl).hostname)) {
  throw new Error("The end-to-end tests only run against a local database.");
}

const servers = [];
let ownsContainer = false;
let isStopping = false;

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit", ...options });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args[0]} exited with ${code}`))));
  });
}

function serve(name, args, options) {
  const log = openSync(path.join(logDir, `${name}.log`), "w");
  const child = spawn(process.execPath, args, { stdio: ["ignore", log, log], ...options });
  servers.push({ name, child });
}

function assertRunning() {
  const stopped = servers.find(({ child }) => child.exitCode !== null || child.signalCode !== null);
  if (stopped) {
    throw new Error(`${stopped.name} stopped:\n${readFileSync(path.join(logDir, `${stopped.name}.log`), "utf8")}`);
  }
}

async function waitFor(name, check) {
  const limit = Date.now() + 60_000;
  while (Date.now() < limit) {
    assertRunning();
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${name} did not start in time.`);
}

const answers = (url) => () => fetch(url).then(({ status }) => status < 500, () => false);

function accepts(port) {
  return new Promise((resolve) => {
    const socket = connect(port, HOST);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

function databaseIsReady() {
  const { status } = spawnSync("docker", ["exec", CONTAINER, "pg_isready", "-h", HOST, "-U", "seniorease"], { stdio: "ignore" });
  return status === 0;
}

async function startDatabase() {
  if (process.env.E2E_DATABASE_URL) return;
  spawnSync("docker", ["rm", "--force", "--volumes", CONTAINER], { stdio: "ignore" });
  ownsContainer = true;
  await run("docker", [
    "run",
    "--detach",
    "--rm",
    "--name",
    CONTAINER,
    "--publish",
    `${HOST}:${DB_PORT}:5432`,
    "--tmpfs",
    "/var/lib/postgresql/data",
    "--env",
    "POSTGRES_USER=seniorease",
    "--env",
    "POSTGRES_PASSWORD=seniorease",
    "--env",
    "POSTGRES_DB=seniorease_e2e",
    "postgres:16-alpine",
    "-c",
    "fsync=off",
  ]);
  await waitFor("Postgres", databaseIsReady);
}

async function build() {
  await run("pnpm", ["exec", "prisma", "generate"], { cwd: apiDir });
  await run(
    "pnpm",
    ["exec", "turbo", "run", "build", "--filter=@seniorease/api", "--filter=@seniorease/web", "--output-logs=errors-only"],
    { env: { ...process.env, NEXT_PUBLIC_API_URL: apiUrl, NEXT_PUBLIC_GOOGLE_CLIENT_ID: googleClientId } },
  );
}

async function startServers() {
  await run("pnpm", ["exec", "prisma", "migrate", "deploy"], { cwd: apiDir, env: { ...process.env, DATABASE_URL: databaseUrl } });

  serve("api", ["--require", path.join(here, "clock.cjs"), "dist/main.js"], {
    cwd: apiDir,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: randomBytes(32).toString("hex"),
      JWT_EXPIRES_IN: "7d",
      PORT: String(API_PORT),
      TRUSTED_PROXIES: "1",
      GOOGLE_CLIENT_ID: googleClientId,
      GOOGLE_CLIENT_SECRET: "e2e",
    },
  });

  const standalone = path.join(webDir, ".next/standalone/apps/web");
  cpSync(path.join(webDir, ".next/static"), path.join(standalone, ".next/static"), { recursive: true });
  if (existsSync(path.join(webDir, "public"))) {
    cpSync(path.join(webDir, "public"), path.join(standalone, "public"), { recursive: true });
  }
  serve("web", ["server.js"], {
    cwd: standalone,
    env: { ...process.env, NODE_ENV: "production", HOSTNAME: HOST, PORT: String(WEB_PORT) },
  });

  await Promise.all([waitFor("The API", answers(`${apiUrl}/care/me`)), waitFor("The web app", answers(webUrl))]);
}

async function stop() {
  if (isStopping) return;
  isStopping = true;
  for (const { child } of servers) child.kill("SIGTERM");
  if (ownsContainer) spawnSync("docker", ["rm", "--force", "--volumes", CONTAINER], { stdio: "ignore" });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    void stop().finally(() => process.exit(1));
  });
}

try {
  for (const port of [API_PORT, WEB_PORT]) {
    if (await accepts(port)) throw new Error(`Port ${port} is already in use.`);
  }
  rmSync(logDir, { recursive: true, force: true });
  mkdirSync(logDir, { recursive: true });
  await Promise.all([startDatabase(), build()]);
  await startServers();
  const env = { ...process.env, E2E_API_URL: apiUrl, E2E_WEB_URL: webUrl, E2E_DATABASE_URL: databaseUrl };
  if (process.argv.includes("--serve")) {
    console.log(`Web ${webUrl}\nAPI ${apiUrl}\nDatabase ${databaseUrl}\nCtrl+C stops everything.`);
    await new Promise((resolve) => servers[0].child.once("exit", resolve));
  } else {
    const cli = path.join(path.dirname(createRequire(import.meta.url).resolve("@playwright/test/package.json")), "cli.js");
    const args = process.argv.slice(2).filter((arg) => arg !== "--");
    const child = spawn(process.execPath, [cli, "test", ...args], { cwd: packageDir, env, stdio: "inherit" });
    process.exitCode = await new Promise((resolve) => child.once("exit", (code) => resolve(code ?? 1)));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await stop();
}
