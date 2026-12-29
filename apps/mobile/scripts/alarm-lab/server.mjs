import { createServer } from "node:http";

export const PERSON = "7d0c1f5e-6a55-4b52-9d3b-6f3d8f0f1a01";
export const TOKEN = "lab-token-1234567890";

const page = (title) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<script>const early = window.SeniorEaseApp ? SeniorEaseApp.platform + " " + SeniorEaseApp.version : "ausente";</script>
<script src="/_next/lab.js" defer></script>
<style>body{margin:0;padding:16px;background:#faf6ef;color:#2a2420;font:20px sans-serif}
button,a{display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:14px;border:2px solid #135a5b;border-radius:12px;background:#fffefb;color:#135a5b;font:inherit;text-align:center}</style>
</head>
<body>
<h1>${title}</h1>
<p id="app"></p><p id="path"></p><p id="status">Situação: nenhuma</p><p id="reloads">Recarregou 0</p><p id="session"></p>
<button onclick="connect()">Conectar celular</button>
<button onclick="say({type:'doses-changed'})">Dia mudou</button>
<button onclick="say({type:'open-alarm-settings'})">Abrir ajustes</button>
<button onclick="leave('account')">Conta da família</button>
<button onclick="leave(null)">Sair daqui</button>
<button onclick="history.pushState({}, '', '/interna'); document.querySelector('h1').textContent = 'Tela interna'">Avançar por dentro</button>
<a href="/outra">Outra página</a>
<a href="https://example.com/">Site de fora</a>
<script>
const say = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));
const show = (id, text) => { document.getElementById(id).textContent = text; };
let reloads = 0;
function announce() {
  const token = localStorage.getItem("token");
  show("session", token ? "Conectado" : "Desconectado");
  fetch("/opened?" + (token ? "connected" : "disconnected"));
  if (token) say({ type: "session", access: "device", token, personId: "${PERSON}" });
}
function connect() { localStorage.setItem("token", "${TOKEN}"); announce(); }
function leave(access) { localStorage.removeItem("token"); say({ type: "session", access }); show("session", "Desconectado"); }
window.addEventListener("seniorease:app", ({ detail }) => {
  if (detail.type === "doses-changed") show("reloads", "Recarregou " + ++reloads);
  if (detail.type === "alarm-status") show("status", "Situação: " + (detail.ready ? "pronto" : detail.problems.join(" ")));
});
show("app", "Aplicativo " + early);
show("path", "Caminho " + location.pathname);
addEventListener("popstate", () => { document.querySelector("h1").textContent = "Hoje"; });
addEventListener("load", announce);
</script>
</body></html>`;

const PAGE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
};

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function readBody(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body ? JSON.parse(body) : {};
}

export async function startServer({ webPort = 8080, apiPort = 8081 } = {}) {
  const server = {
    clockOffset: 0,
    mode: "ok",
    delay: 0,
    webDelay: 0,
    refuse: null,
    oldDeadline: null,
    alarms: [],
    confirmations: [],
    snoozes: [],
    lists: 0,
    opened: 0,
    isConnected: false,
    now: () => Date.now() + server.clockOffset,
    reset() {
      Object.assign(server, { mode: "ok", delay: 0, webDelay: 0, refuse: null, oldDeadline: null });
      Object.assign(server, { alarms: [], confirmations: [], snoozes: [], lists: 0 });
    },
  };

  const web = createServer(async (request, response) => {
    if (request.url.startsWith("/_next/")) return response.writeHead(200, { "Content-Type": "text/javascript" }).end("");
    if (request.url.startsWith("/opened")) {
      server.opened += 1;
      server.isConnected = request.url.endsWith("?connected");
      return response.writeHead(204).end();
    }
    const { webDelay } = server;
    server.webDelay = 0;
    await wait(webDelay);
    response.writeHead(200, PAGE_HEADERS).end(page(request.url === "/outra" ? "Segunda página" : "Hoje"));
  });

  const api = createServer(async (request, response) => {
    const answer = (status, body) =>
      response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    const problem = (statusCode, message) => answer(statusCode, { statusCode, message });
    const { pathname, searchParams } = new URL(request.url, "http://lab");
    const body = await readBody(request);
    await wait(server.delay);
    if (server.mode === "down") return response.writeHead(503, { "Content-Type": "text/html" }).end("<html>waking</html>");
    if (server.mode === "unauthorized" || request.headers.authorization !== `Bearer ${TOKEN}`) {
      return problem(401, "Entre de novo.");
    }
    const base = `/care/people/${PERSON}`;
    const day = { personId: PERSON, date: "", timeZone: "America/Sao_Paulo", doses: [] };

    if (request.method === "GET" && pathname === `${base}/alarms`) {
      const days = Number(searchParams.get("days") ?? 7);
      if (!(days >= 1 && days <= 14)) return problem(400, "Informe de 1 a 14 dias.");
      server.lists += 1;
      const now = server.now();
      return answer(200, {
        personId: PERSON,
        personName: "Maria",
        timeZone: "America/Sao_Paulo",
        generatedAt: new Date(now).toISOString(),
        until: new Date(now + days * 86_400_000).toISOString(),
        alarms: [...server.alarms].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)),
      });
    }

    const dose = server.alarms.find(
      (alarm) =>
        alarm.medicationId === body.medicationId && Date.parse(alarm.scheduledFor) === Date.parse(body.scheduledFor),
    );

    if (request.method === "POST" && pathname === `${base}/doses/confirm`) {
      server.confirmations.push(body);
      if (server.refuse) return problem(server.refuse, "Recusado no teste.");
      if (!dose) return problem(404, "Não encontramos este horário de remédio.");
      if (Date.parse(body.takenAt) > server.now() + 300_000) return problem(400, "Relógio errado.");
      dose.confirmed = true;
      return answer(200, day);
    }

    if (request.method === "POST" && pathname === `${base}/doses/snooze`) {
      server.snoozes.push(body);
      if (!dose) return problem(404, "Não encontramos este horário de remédio.");
      dose.snoozedUntil = new Date(server.oldDeadline ?? server.now() + 600_000).toISOString();
      return answer(200, day);
    }

    return problem(404, "Rota desconhecida.");
  });

  await Promise.all([
    new Promise((resolve) => web.listen(webPort, resolve)),
    new Promise((resolve) => api.listen(apiPort, resolve)),
  ]);
  return Object.assign(server, {
    close() {
      for (const item of [web, api]) {
        item.closeAllConnections();
        item.close();
      }
    },
  });
}
