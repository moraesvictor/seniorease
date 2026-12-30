import { appendFileSync, writeFileSync } from "node:fs";
import * as phone from "./phone.mjs";
import { startServer, TOKEN } from "./server.mjs";

const { adb, OUT, PKG, shell, shot, sleep, until } = phone;
const LOSARTANA = ["0b6f7a52-0d53-4d0f-8a5c-111111111111", "Losartana 50 mg", "1 comprimido com água"];
const METFORMINA = ["0b6f7a52-0d53-4d0f-8a5c-222222222222", "Metformina 850 mg", "Depois do café"];
const VITAMINA = ["0b6f7a52-0d53-4d0f-8a5c-333333333333", "Vitamina D", ""];
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const STATE = `/data/user_de/0/${PKG}/shared_prefs/medication-alarm.xml`;
const ACCESS = `/data/data/${PKG}/shared_prefs/seniorease-access.xml`;

const results = [];
let current = "";
let failures = 0;
const server = await startServer();

function check(name, passed, detail = "") {
  if (!passed) failures += 1;
  results.push({ scenario: current, name, passed: Boolean(passed), detail: String(detail) });
  console.log(`${passed ? "PASS" : "FAIL"} ${current}: ${name}${detail === "" ? "" : ` (${detail})`}`);
  if (!passed) shot(`falha-${failures}`);
}

const note = (text) => check(text, true);

function dose([medicationId, name, instructions], at, extra = {}) {
  const time = new Date(at - 3 * HOUR).toISOString().slice(11, 16);
  return { medicationId, name, instructions, time, scheduledFor: new Date(at).toISOString(), confirmed: false, snoozedUntil: null, ...extra };
}

const snoozedDose = (medicine, at) => dose(medicine, at - 10 * MINUTE, { snoozedUntil: new Date(at).toISOString() });

const matchClocks = () => (server.clockOffset = phone.deviceNow() - Date.now());

async function refresh() {
  const { lists } = server;
  phone.wake();
  await phone.openApp();
  const updated = await until(() => server.lists > lists, 60);
  await sleep(2);
  return Boolean(updated);
}

async function connect() {
  phone.wake();
  await phone.openApp();
  const isOn = await until(() => {
    const found = phone.texts();
    return found.includes("Conectado") ? "yes" : found.includes("Desconectado") && "no";
  }, 60) ?? (server.isConnected && phone.topPackage() === PKG && "yes");
  if (!isOn) throw new Error(`O site não abriu. Na tela: ${phone.texts().join(" | ").slice(0, 400)}`);
  if (isOn === "no") await phone.tap("Conectar celular");
  if (await phone.sees("Ajustes do alarme", 8)) shell("input keyevent KEYCODE_BACK");
  if (!(await until(() => server.isConnected || phone.texts().includes("Conectado"), 15))) throw new Error("Não conectou");
}

async function plan(...alarms) {
  server.alarms = alarms;
  if (!(await refresh())) throw new Error("O aplicativo não buscou os alarmes");
}

async function ringsAt(at, extraSeconds = 25) {
  const rang = await phone.waitRing((at - phone.deviceNow()) / 1000 + extraSeconds);
  const delay = phone.deviceNow() - at;
  check("toca", rang, rang ? `até ${Math.max(0, delay)} ms depois da hora` : "não tocou");
  if (!rang) throw new Error("Não tocou");
  await sleep(4);
}

async function answer(text) {
  if (!phone.alarmOnTop()) {
    shell("cmd statusbar expand-notifications");
    await sleep(2);
  }
  await phone.tap(text);
  await sleep(1);
}

const confirmed = (medicine, seconds = 30) =>
  until(() => server.confirmations.find(({ medicationId }) => medicationId === medicine[0]), seconds);

async function restartLocked() {
  const at = phone.deviceNow() + 210_000;
  await plan(snoozedDose(LOSARTANA, at), dose(VITAMINA, at + 24 * HOUR));
  await phone.reboot();
  check("ainda bloqueado por senha", !phone.isUnlocked());
  await ringsAt(at, 60);
  check("som no canal de alarme", phone.hasSound());
  check("tela cheia antes do desbloqueio", phone.alarmOnTop());
  shot("19-reiniciado-com-senha");
  await answer("Sim, já tomei");
  check("para ao responder", await phone.waitQuiet(8));
  check("espera o desbloqueio para enviar", server.confirmations.length === 0);
  await sleep(6);
  check("continua sem enviar enquanto não desbloqueia", !phone.isUnlocked() && server.confirmations.length === 0);
  check("a senha desbloqueou o emulador", await phone.unlock("1234"));
  check("entrega depois do desbloqueio", await confirmed(LOSARTANA, 150));
  check("outros alarmes continuam marcados", phone.armed() === 1, phone.armed());
}

const scenarios = {
  async "Site por dentro e ajustes"() {
    server.webDelay = 9_000;
    await phone.openApp();
    check("explica a demora", await phone.sees("Pode levar até 1 minuto", 20));
    shot("01-esperando");
    check("abre o site", await phone.sees("Conectar celular", 40));
    check("SeniorEaseApp existe antes da página", await phone.sees("Aplicativo android 1.0.0", 10), phone.texts().find((text) => text.startsWith("Aplicativo")));
    await phone.tap("Conectar celular");
    check("mostra os ajustes que faltam", await phone.sees("Funcionar com a tela apagada", 20));
    shot("02-ajustes");
    await sleep(2);
    check("buscou os alarmes", server.lists > 0);
    check("acesso cifrado no aparelho", !shell(`cat ${ACCESS} ${STATE}`).includes(TOKEN) && shell(`cat ${ACCESS}`).includes("access"));
    shell("input keyevent KEYCODE_BACK");
    check("voltar fecha os ajustes e o site sabe o que falta", await phone.sees("Situação: battery", 15));
    shot("03-site");
    await phone.tap("Outra página");
    await phone.sees("Segunda página", 15);
    shell("input keyevent KEYCODE_BACK");
    check("voltar do Android volta a página", await phone.sees("Hoje", 15));
    await phone.tap("Avançar");
    await phone.sees("Tela interna", 10);
    shell("input keyevent KEYCODE_BACK");
    check("voltar funciona nas telas internas do site", await phone.sees("Hoje", 10));
    await phone.tap("Site de fora");
    check("endereço de fora abre no navegador", await until(() => phone.topPackage() && phone.topPackage() !== PKG, 20), phone.topPackage());
    shell(`am force-stop ${PKG}`);
    phone.wake();
    await phone.openApp();
    check("sessão continua depois de fechar", await phone.sees("Conectado", 40));
  },

  async "Teste do alarme"() {
    await refresh();
    await phone.tap("Abrir ajustes");
    await phone.tap("Testar o alarme agora", { scroll: true });
    phone.lock();
    check("toca com a tela bloqueada", await phone.waitRing(25));
    await sleep(4);
    shot("04-teste-do-alarme");
    await answer("Meus remédios");
    check("para e não manda nada ao servidor", (await phone.waitQuiet(8)) && server.confirmations.length === 0);
    await sleep(6);
    phone.wake();
    shell("input keyevent KEYCODE_BACK");
  },

  async "Meus remédios"() {
    const at = phone.deviceNow() + 30_000;
    await plan(dose(LOSARTANA, at));
    await phone.tap("Outra página");
    await phone.sees("Segunda página", 15);
    phone.lock();
    await ringsAt(at);
    check("primeiro toque só tem Meus remédios", (await phone.sees("Meus remédios", 10)) && !phone.texts().some((text) => /já tomei|ainda não/i.test(text)));
    shot("21-primeiro-toque");
    const opened = phone.deviceNow();
    await answer("Meus remédios");
    check("para o som", await phone.waitQuiet(8));
    check("abre o aplicativo na tela Hoje", (await phone.sees("Caminho /today", 40)) && phone.topPackage() === PKG && !phone.alarmOnTop());
    shot("22-aplicativo-aberto");
    check("abrir não confirma", server.confirmations.length === 0);
    const again = await phone.waitRing(200);
    const minutes = (phone.deviceNow() - opened) / MINUTE;
    check("sem marcar, toca de novo em 3 minutos", again && minutes > 2.9 && minutes < 3.3, `${minutes.toFixed(1)} min`);
    await sleep(3);
    check("pergunta se já tomou", (await phone.sees("Você já tomou este remédio?", 10)) && (await phone.sees("Ainda não", 5)));
    shot("23-pergunta");
    await answer("Sim, já tomei");
    check("confirma e não toca mais", (await confirmed(LOSARTANA)) && (await phone.waitQuiet(8)) && phone.armed() === 0, phone.armed());
    const next = phone.deviceNow() + 30_000;
    await plan(dose(LOSARTANA, next));
    phone.lock();
    await ringsAt(next);
    check("avisa que este remédio já foi tomado há pouco", await phone.sees("Você tomou este remédio às", 10));
    shot("24-tomado-ha-pouco");
    server.alarms[0].confirmed = true;
    await refresh();
    check("para quando a dose é confirmada", await phone.waitQuiet(15));
  },

  async "Vários alarmes e o mesmo horário"() {
    const at = phone.deviceNow() + 35_000;
    const later = at + 100_000;
    const reloads = () => Number(phone.texts().find((text) => text.startsWith("Recarregou"))?.split(" ")[1]);
    const before = reloads();
    await plan(
      snoozedDose(LOSARTANA, at),
      snoozedDose(METFORMINA, at),
      snoozedDose(VITAMINA, later),
      ...Array.from({ length: 13 }, (_, day) => dose(LOSARTANA, at + (day + 1) * 24 * HOUR)),
    );
    check("marca todos os horários", phone.armed() === 15, `${phone.armed()} de 15`);
    phone.lock();
    await ringsAt(at);
    check("som no canal de alarme", phone.hasSound());
    check("tela cheia sobre o bloqueio", phone.alarmOnTop());
    check("pergunta de um remédio por vez", (await phone.sees(LOSARTANA[1], 10)) && !phone.texts().some((text) => text.includes(METFORMINA[1])));
    check("a pergunta não traz outros avisos", !phone.texts().some((text) => /família|marcou/i.test(text)));
    shot("05-dois-remedios");
    await phone.tap(`Sim, já tomei ${LOSARTANA[1]}`);
    await sleep(1);
    shot("06-um-respondido");
    check("confirma um", await confirmed(LOSARTANA));
    check("não confirma o outro sozinho", !(await confirmed(METFORMINA, 3)));
    check("para o som ao responder", await phone.waitQuiet(8));
    check("depois pergunta do segundo", await phone.sees(METFORMINA[1], 10));
    await sleep(2);
    shot("25-segundo-remedio");
    await phone.tap(`Sim, já tomei ${METFORMINA[1]}`);
    check("confirma o segundo", await confirmed(METFORMINA));
    await sleep(1);
    shot("07-tudo-certo");
    phone.lock();
    await ringsAt(later);
    await answer("Sim, já tomei");
    check("alarme seguinte também toca e confirma", await confirmed(VITAMINA));
    check("uma confirmação por remédio", server.confirmations.length === 3, server.confirmations.length);
    await phone.openApp();
    check("o site é avisado", await until(() => reloads() >= before + 3, 15), `${before} para ${reloads()}`);
  },

  async "Sem internet, aplicativo fechado e sono profundo"() {
    const at = phone.deviceNow() + 200_000;
    await plan(snoozedDose(LOSARTANA, at), dose(VITAMINA, at + 6 * HOUR));
    await phone.goOffline();
    const closed = await phone.closeProcess();
    check("aplicativo fechado de verdade", closed, closed);
    const deep = await phone.sleepDeeplyUntil(at);
    check("sono profundo antes do alarme", deep.isIdle, deep.detail);
    await ringsAt(at);
    check("som no canal de alarme", phone.hasSound());
    check("tela cheia sobre o bloqueio", phone.alarmOnTop());
    shot("08-sono-profundo");
    check("faz uma pausa sem resposta", await phone.waitQuiet(75));
    const again = await phone.sleepDeeplyUntil(at + 180_000);
    check("sono profundo durante a pausa", again.isIdle, again.detail);
    check("toca de novo depois da pausa", await phone.waitRing(60));
    await sleep(3);
    const tapped = phone.deviceNow();
    await answer("Sim, já tomei");
    check("para ao responder sem internet", await phone.waitQuiet(8));
    check("nada chegou ao servidor ainda", server.confirmations.length === 0);
    check("guardou a resposta no aparelho", /takenAt/.test(shell(`cat ${STATE}`)));
    phone.leaveDeepIdle();
    await phone.closeProcess();
    shell(`am start -n ${PKG}/.MainActivity`);
    phone.wake();
    check("sem internet mostra os guardados", (await phone.sees("Sem internet", 30)) && (await phone.sees(VITAMINA[1], 10)));
    shot("09-sem-internet");
    shell("input keyevent KEYCODE_HOME");
    await phone.goOnline();
    const sent = await confirmed(LOSARTANA, 150);
    const drift = sent ? Math.abs(Date.parse(sent.takenAt) - tapped) : NaN;
    check("entrega sozinho quando a internet volta, com a hora do toque", drift < 8_000, `${drift} ms de diferença`);
    await sleep(5);
    check("entrega uma vez só", server.confirmations.length === 1, server.confirmations.length);
  },

  async "Confirmar na lista sem internet"() {
    const at = phone.deviceNow() + 25_000;
    await plan(dose(METFORMINA, at));
    await phone.goOffline();
    await ringsAt(at);
    shell("input keyevent KEYCODE_BACK");
    shell(`am force-stop ${PKG}`);
    phone.wake();
    await phone.openApp();
    await phone.sees("Falta confirmar", 40);
    shot("10-lista-sem-internet");
    await phone.tap(`Já tomei ${METFORMINA[1]}`);
    check("anota na hora", await phone.sees("Anotado!", 10));
    shot("11-anotado");
    const { opened } = server;
    await phone.goOnline();
    check("entrega e reabre o site", (await confirmed(METFORMINA, 120)) && (await until(() => server.opened > opened, 60)));
    await sleep(5);
    shot("12-site-de-volta");
    const isReadable = await phone.sees("Conectado", 40, 6);
    check("leitor de tela enxerga o site reaberto", isReadable, isReadable ? "" : phone.outline());
  },

  async "Lembrar daqui a pouco com prazo antigo do servidor"() {
    const at = phone.deviceNow() + 25_000;
    await plan(snoozedDose(LOSARTANA, at));
    server.oldDeadline = phone.deviceNow() - 3 * MINUTE;
    phone.lock();
    await ringsAt(at);
    const asked = phone.deviceNow();
    await answer("Ainda não");
    check("diz quando volta a tocar", await phone.sees("O alarme toca de novo em 10 minutos", 3, 0));
    check("para o som", await phone.waitQuiet(8));
    check("a família fica sabendo", await until(() => server.snoozes.length === 1, 20));
    await refresh();
    check("prazo antigo não apaga o próximo toque", phone.armed() === 1, phone.armed());
    await phone.setClock(asked + 8.5 * MINUTE);
    matchClocks();
    await sleep(5);
    phone.lock();
    check("não toca antes de 10 minutos", !phone.isRinging());
    const again = await phone.waitRing(120);
    const minutes = (phone.deviceNow() - asked) / MINUTE;
    check("toca 10 minutos depois do toque", again && minutes > 9.8 && minutes < 10.4, `${minutes.toFixed(1)} min, relógio adiantado no meio`);
    await sleep(3);
    await answer("Sim, já tomei");
    check("confirma", await confirmed(LOSARTANA));
  },

  async "Reiniciar com senha, sem desbloquear"() {
    shell("locksettings set-pin 1234");
    try {
      await restartLocked();
    } finally {
      shell("locksettings clear --old 1234");
      phone.wake();
    }
  },

  async "Celular em uso"() {
    const at = phone.deviceNow() + 25_000;
    await plan(dose(LOSARTANA, at), snoozedDose(METFORMINA, at + 100_000));
    await phone.goHome();
    await ringsAt(at);
    check("aviso aparece por cima", await until(() => phone.nodes(true).some(({ text }) => text === "Meus remédios"), 15));
    shot("15-celular-em-uso");
    await phone.tap("Meus remédios", { isEveryWindow: true });
    check("o aviso para o som e abre o aplicativo", (await phone.waitQuiet(8)) && (await phone.sees("Caminho /today", 40)));
    server.alarms[0].confirmed = true;
    await phone.tap("Dia mudou");
    check("cancela o que foi marcado no aplicativo", await until(() => phone.armed() === 1, 15), phone.armed());
    await phone.goHome();
    await ringsAt(at + 100_000);
    check("o aviso pergunta se já tomou", await until(() => phone.nodes(true).some(({ text }) => text === "Sim, já tomei"), 15));
    shot("20-aviso-pergunta");
    await phone.tap("Sim, já tomei", { isEveryWindow: true });
    check("confirma pelo aviso e para", (await confirmed(METFORMINA)) && (await phone.waitQuiet(8)));
  },

  async "Letra grande"() {
    shell("settings put system font_scale 1.8");
    try {
      shell(`am force-stop ${PKG}`);
      await connect();
      const at = phone.deviceNow() + 50_000;
      await plan(snoozedDose(LOSARTANA, at), snoozedDose(["0b6f7a52-0d53-4d0f-8a5c-444444444444", "Hidroclorotiazida 25 mg", "Meio comprimido depois do almoço, com um copo cheio de água"], at));
      shot("16-letra-grande-site");
      await phone.tap("Abrir ajustes");
      await sleep(2);
      shot("17-letra-grande-ajustes");
      phone.lock();
      await ringsAt(at);
      check("os dois botões cabem na tela", (await phone.sees("Sim, já tomei", 10)) && (await phone.sees("Ainda não", 5)));
      shot("18-letra-grande-alarme");
      await phone.tap("Ainda não");
      await sleep(1);
      shot("26-letra-grande-ainda-nao");
      check("depois pergunta do segundo", await phone.sees(LOSARTANA[1], 10));
      await sleep(2);
      await phone.tap(`Sim, já tomei ${LOSARTANA[1]}`);
      check("confirma só o segundo", (await confirmed(LOSARTANA)) && server.confirmations.length === 1, server.confirmations.length);
      check("o primeiro fica para daqui a pouco", server.snoozes.length === 1 && phone.armed() === 1, phone.armed());
    } finally {
      shell("settings put system font_scale 1.0");
    }
  },

  async "Confirmado pelo site ou pela família"() {
    const at = phone.deviceNow() + 35_000;
    await plan(dose(LOSARTANA, at));
    server.alarms[0].confirmed = true;
    await phone.tap("Dia mudou");
    check("cancela ao confirmar no site", await until(() => phone.armed() === 0, 15));
    await sleep(Math.max(0, (at - phone.deviceNow()) / 1000 + 5));
    check("não toca", !phone.isRinging());
    const next = phone.deviceNow() + 25_000;
    await plan(dose(METFORMINA, next));
    phone.lock();
    server.alarms[0].confirmed = true;
    await sleep((next - phone.deviceNow()) / 1000 + 1);
    check("confirmado longe daqui: confere na hora e para", await phone.waitQuiet(8));
    check("não toca de novo", phone.armed() === 0, phone.armed());
  },

  async "Servidor lento e fora do ar"() {
    const at = phone.deviceNow() + 45_000;
    await plan(snoozedDose(LOSARTANA, at), dose(VITAMINA, at + 24 * HOUR));
    server.mode = "down";
    await phone.openApp();
    await sleep(6);
    check("fora do ar não apaga alarmes", phone.armed() === 2, phone.armed());
    server.mode = "ok";
    server.delay = 50_000;
    phone.lock();
    await ringsAt(at);
    await answer("Sim, já tomei");
    check("servidor lento não segura a resposta", await phone.waitQuiet(5));
    server.delay = 0;
    check("entrega quando ele responde", await confirmed(LOSARTANA, 150));
  },

  async "Resposta recusada pelo servidor"() {
    const at = phone.deviceNow() + 25_000;
    await plan(snoozedDose(LOSARTANA, at));
    server.refuse = 400;
    phone.lock();
    await ringsAt(at);
    const { lists } = server;
    await answer("Sim, já tomei");
    await confirmed(LOSARTANA);
    check("avisa a pessoa", await until(() => phone.notices().includes("Avise sua família"), 15));
    check("busca a lista de novo", await until(() => server.lists > lists, 15));
    const attempts = server.confirmations.length;
    await sleep(35);
    check("não insiste", server.confirmations.length === attempts, attempts);
    check("não toca de novo a dose que a pessoa já marcou", !phone.isRinging() && phone.armed() === 0, phone.armed());
    phone.wake();
    shell("cmd statusbar expand-notifications");
    await sleep(2);
    shot("13-aviso-recusado");
    shell("cmd statusbar collapse");
  },

  async "Mudança de fuso"() {
    const at = phone.deviceNow() + 60_000;
    await plan(snoozedDose(LOSARTANA, at));
    const before = shell("date +%H").trim();
    shell("cmd alarm set-timezone America/Manaus || true");
    if (shell("getprop persist.sys.timezone").trim() !== "America/Manaus") shell("service call alarm 3 s16 America/Manaus");
    await sleep(2);
    check("fuso mudou", shell("date +%H").trim() !== before, shell("getprop persist.sys.timezone").trim());
    check("alarme continua marcado", phone.armed() === 1, phone.armed());
    phone.lock();
    await ringsAt(at);
    await answer("Sim, já tomei");
    check("toca no mesmo instante e confirma", await confirmed(LOSARTANA));
    shell("cmd alarm set-timezone America/Sao_Paulo || service call alarm 3 s16 America/Sao_Paulo");
  },

  async "Lista antiga e muito tempo sem atualizar"() {
    const start = phone.deviceNow();
    const at = start + 25 * HOUR;
    await plan(snoozedDose(LOSARTANA, at), dose(VITAMINA, start + 72 * HOUR));
    await phone.goOffline();
    await phone.setClock(at - 25_000);
    matchClocks();
    phone.lock();
    await ringsAt(at);
    check("diz que a lista está antiga", await phone.sees("sem atualizar desde ontem", 10));
    shot("14-lista-antiga");
    await answer("Sim, já tomei");
    await phone.setClock(start + 48 * HOUR + 2 * MINUTE);
    matchClocks();
    check("avisa depois de 2 dias", await until(() => phone.notices().includes("Alarmes sem atualizar"), 200, 3));
    await phone.goOnline();
    await refresh();
    check("aviso some ao atualizar", await until(() => !/android.title=String \(Alarmes sem atualizar\)/.test(phone.notices().split("Archive")[0]), 30));
    await phone.setClock(Date.now());
    matchClocks();
  },

  async "Família desconecta o celular (401)"() {
    const at = phone.deviceNow() + 45_000;
    await plan(dose(LOSARTANA, at), dose(VITAMINA, at + 24 * HOUR));
    server.mode = "unauthorized";
    await phone.openApp();
    check("cancela todos os alarmes", await until(() => phone.armed() === 0, 20));
    check("apaga acesso e remédios", !shell(`cat ${ACCESS}`).includes('name="access"') && !shell(`cat ${STATE}`).includes("Losartana"));
    check("avisa que os alarmes pararam", await until(() => phone.notices().includes("Os alarmes pararam"), 10));
    await sleep((at - phone.deviceNow()) / 1000 + 5);
    check("não toca", !phone.isRinging());
  },

  async "Sair pelo site"() {
    shell(`am force-stop ${PKG}`);
    await connect();
    await plan(dose(LOSARTANA, phone.deviceNow() + HOUR));
    check("marca o alarme", phone.armed() === 1, phone.armed());
    await phone.tap("Conta da família");
    check("conta da família apaga alarmes e acesso", (await until(() => phone.armed() === 0, 10)) && !shell(`cat ${ACCESS}`).includes('name="access"'));
  },
};

async function prepare() {
  adb("install", "-r", "-g", process.argv[2]);
  const isRoot = await phone.becomeRoot();
  shell("cmd alarm set-timezone America/Sao_Paulo || service call alarm 3 s16 America/Sao_Paulo");
  shell("settings put system time_12_24 24; settings put system screen_off_timeout 600000; svc power stayon false");
  phone.keepClock();
  adb("logcat", "-G", "8M");
  adb("logcat", "-c");
  phone.wake();
  const isSettled = await phone.waitGoogleServices();
  current = "Preparo";
  check("emulador terminou de se atualizar", isSettled);
  check("acesso de teste ao emulador", isRoot, `Android ${shell("getprop ro.build.version.release").trim()}, API ${phone.sdk()}`);
}

const wanted = (process.env.LAB_ONLY ?? "").split(",").filter(Boolean);
await prepare();
for (const [name, run] of Object.entries(scenarios)) {
  if (wanted.length > 0 && !wanted.some((part) => name.includes(part))) continue;
  current = name;
  console.log(`\n== ${name}`);
  server.reset();
  await phone.goOnline();
  matchClocks();
  try {
    if (!name.startsWith("Site por dentro")) await connect();
    await run();
  } catch (error) {
    check("chega ao fim", false, error.message);
  }
  phone.leaveDeepIdle();
  shell("cmd statusbar collapse");
}

const signs = [`Process: ${PKG},`, `>>> ${PKG} <<<`, `ANR in ${PKG}`, `depends on provider`];
const crashes = adb("logcat", "-d", "-v", "time")
  .split("\n")
  .filter((line) => signs.some((sign) => line.includes(sign)) && line.includes(PKG));
current = "Fim";
check("nenhuma quebra do aplicativo", crashes.length === 0, crashes.length === 0 ? 0 : crashes.join(" ").slice(0, 400));
note(`Falhas: ${failures}`);
const header = `### Android ${shell("getprop ro.build.version.release").trim()} (API ${phone.sdk()})`;
const rows = results.map(({ scenario, name, passed, detail }) => `| ${scenario} | ${name} | ${passed ? "passou" : "FALHOU"} | ${detail.replaceAll("|", "/")} |`);
const summary = [header, "", "| Cenário | Conferência | Resultado | Detalhe |", "|---|---|---|---|", ...rows, ""].join("\n");
writeFileSync(`${OUT}/summary.md`, summary);
writeFileSync(`${OUT}/logcat.txt`, adb("logcat", "-d", "-v", "time"));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
server.close();
process.exit(failures > 0 ? 1 : 0);
