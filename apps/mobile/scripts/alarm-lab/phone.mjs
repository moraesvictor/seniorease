import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

export const PKG = "br.com.seniorease.app";
export const OUT = process.env.LAB_OUT ?? "alarm-lab-results";
mkdirSync(OUT, { recursive: true });

export const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

export function adb(...args) {
  try {
    return execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64e6, timeout: 120_000, stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    return `${error.stdout ?? ""}${error.stderr ?? ""}`;
  }
}

export const shell = (command) => adb("shell", command).replaceAll("\r", "");

export async function until(check, seconds, pause = 0.5) {
  const limit = Date.now() + seconds * 1000;
  for (;;) {
    const found = await check();
    if (found) return found;
    if (Date.now() > limit) return null;
    await sleep(pause);
  }
}

export const sdk = () => Number(shell("getprop ro.build.version.sdk").trim());
export const deviceNow = () => Number(shell("date +%s%3N").trim());

const SCREEN = "/data/local/tmp/ui.xml";

const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

export function nodes(isEveryWindow = false) {
  shell(`rm -f ${SCREEN}; uiautomator dump ${isEveryWindow ? "--windows " : ""}${SCREEN}`);
  const xml = shell(`cat ${SCREEN}`);
  return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const read = (name) => decode(node.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? "");
    const [left, top, right, bottom] = (read("bounds").match(/-?\d+/g) ?? [0, 0, 0, 0]).map(Number);
    return { text: read("text"), label: read("content-desc"), pkg: read("package"), type: read("class"), left, top, right, bottom };
  });
}

export const texts = () => nodes().flatMap(({ text, label }) => [text, label]).filter(Boolean);

export const sees = (text, seconds = 20, pause = 0.5) =>
  until(() => texts().some((item) => item.includes(text)), seconds, pause);

export const outline = () =>
  nodes()
    .filter(({ pkg }) => pkg === PKG)
    .map(({ type, text, label }) => `${type.split(".").pop()}:${text || label}`)
    .join(" ")
    .slice(0, 500);

export async function tap(text, { seconds = 25, scroll = false, isEveryWindow = false } = {}) {
  const found = await until(() => {
    const matches = nodes(isEveryWindow).filter((node) => [node.text, node.label].some((item) => item.startsWith(text)));
    const node = matches.find(({ bottom, top }) => bottom - top > 8);
    if (!node && scroll) shell("input swipe 500 1500 500 700 300");
    return node;
  }, seconds);
  if (!found) throw new Error(`Não achei "${text}". Na tela: ${texts().join(" | ").slice(0, 600)}`);
  shell(`input tap ${(found.left + found.right) >> 1} ${(found.top + found.bottom) >> 1}`);
}

export function shot(name) {
  const image = execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64e6 });
  writeFileSync(`${OUT}/${name}.png`, image);
}

export function wake() {
  shell("input keyevent KEYCODE_WAKEUP");
  shell("wm dismiss-keyguard");
}

export const isUnlocked = () =>
  /RUNNING_UNLOCKED/.test(shell("dumpsys user").split("UserInfo{0")[1]?.slice(0, 400) ?? "");

export const unlock = (pin) =>
  until(async () => {
    wake();
    await sleep(2);
    shell(`input text ${pin}`);
    shell("input keyevent KEYCODE_ENTER");
    await sleep(4);
    return isUnlocked();
  }, 40, 1);

export const lock = () => shell("input keyevent KEYCODE_SLEEP");

export async function goHome() {
  shell("am start -W -a android.intent.action.MAIN -c android.intent.category.HOME");
  await sleep(2);
}

export async function openApp() {
  await goHome();
  shell(`am start -W -n ${PKG}/.MainActivity`);
  await sleep(1);
}

export const isRinging = () => /isForeground=true/.test(shell(`dumpsys activity services ${PKG}`));
export const waitRing = (seconds) => until(isRinging, seconds, 0.3);
export const waitQuiet = (seconds) => until(() => !isRinging(), seconds, 0.3);
export const hasSound = () => /USAGE_ALARM[^\n]*state:started|state:started[^\n]*USAGE_ALARM/.test(shell("dumpsys audio"));
export const alarmOnTop = () =>
  shell("dumpsys activity activities").split("\n").some((line) => /ResumedActivity/.test(line) && line.includes("AlarmActivity"));
export const topPackage = () =>
  shell("dumpsys activity activities").match(/ResumedActivity[^\n]*? ([\w.]+)\/[\w.]+/)?.[1];

export function armed() {
  const alarms = new Set();
  let alarm = "";
  for (const line of shell("dumpsys alarm").split("\n")) {
    alarm = line.match(/Alarm\{(\w+)/)?.[1] ?? alarm;
    if (line.trim() === "tag=*walarm*:br.com.seniorease.alarm.RING") alarms.add(alarm);
  }
  return alarms.size;
}

export const notices = () => shell("dumpsys notification --noredact");

export function setNetwork(isOn) {
  shell(`svc wifi ${isOn ? "enable" : "disable"}; svc data ${isOn ? "enable" : "disable"}`);
}

export async function goOnline() {
  setNetwork(true);
  await until(() => /1 received/.test(shell("ping -c 1 -W 2 10.0.2.2")), 90, 2);
}

export async function goOffline() {
  setNetwork(false);
  await until(() => !/1 received/.test(shell("ping -c 1 -W 1 10.0.2.2")), 60, 1);
}

export async function closeProcess() {
  await goHome();
  const closed = await until(() => {
    shell(`am kill ${PKG}`);
    return shell(`pidof ${PKG}`).trim() === "";
  }, 30, 2);
  if (closed) return "am kill";
  shell(`kill -9 $(pidof ${PKG})`);
  await sleep(2);
  return shell(`pidof ${PKG}`).trim() === "" ? "kill -9" : null;
}

export async function sleepDeeplyUntil(at) {
  shell("dumpsys battery unplug");
  lock();
  await sleep(3);
  shell("dumpsys deviceidle enable all");
  const states = [];
  let answer = "";
  let longest = 0;
  let since = 0;
  while (at - deviceNow() > 4_000) {
    if (deepState() !== "IDLE") {
      since = 0;
      shell(IDLE_NEAR_ALARMS);
      answer = shell("dumpsys deviceidle force-idle deep").trim();
    }
    states.push(deepState());
    if (states.at(-1) === "IDLE") {
      since ||= Date.now();
      longest = Math.max(longest, Date.now() - since);
    }
    await sleep(1);
  }
  const asleep = states.filter((state) => state === "IDLE").length;
  const summary = `${Math.round(longest / 1000)} s seguidos em IDLE, ${asleep} de ${states.length} leituras, última: ${states.at(-1)}`;
  const isIdle = longest >= DEEP_MS;
  return { isIdle, detail: isIdle ? summary : `${summary}. ${answer} ${idleReport()}` };
}

const DEEP_MS = 20_000;
const IDLE_NEAR_ALARMS = [
  "device_config put device_idle min_time_to_alarm 1000",
  "settings put global device_idle_constants min_time_to_alarm=1000",
  "device_config put alarm_manager min_device_idle_fuzz 1000",
  "device_config put alarm_manager max_device_idle_fuzz 1000",
].join("; ");

const deepState = () => shell("dumpsys deviceidle get deep").trim();

const idleReport = () =>
  shell("dumpsys deviceidle | grep -E 'min_time_to_alarm|mState|Constraint|mForceIdle|mScreenOn|mCharging'; dumpsys alarm | grep -iE 'nowELAPSED|wake from idle|Next alarm clock|mNextWakeFromIdle'")
    .replace(/\s+/g, " ")
    .slice(0, 900);

export function leaveDeepIdle() {
  shell("dumpsys deviceidle unforce");
  shell("dumpsys battery reset");
}

export async function waitGoogleServices() {
  const pid = () => shell("pidof com.google.android.gms.persistent").trim();
  const uptime = () => Number(shell("cat /proc/uptime").split(" ")[0]);
  const first = pid();
  let last = first;
  let since = Date.now();
  return until(() => {
    const now = pid();
    if (now !== last) [last, since] = [now, Date.now()];
    const isPastFirstUpdate = last !== first || uptime() > 240;
    return isPastFirstUpdate && Date.now() - since > 45_000;
  }, 400, 3);
}

export async function becomeRoot() {
  adb("root");
  await sleep(2);
  adb("wait-for-device");
  return shell("id -u").trim() === "0";
}

export async function reboot() {
  adb("reboot");
  await sleep(12);
  adb("wait-for-device");
  await until(() => shell("getprop sys.boot_completed").trim() === "1", 240, 2);
  await becomeRoot();
}

export const keepClock = () =>
  shell("settings put global auto_time 0; cmd time_detector set_auto_detection_enabled false");

export async function setClock(milliseconds) {
  keepClock();
  const start = Date.now();
  const isHeld = await until(async () => {
    const wanted = () => milliseconds + Date.now() - start;
    if (Math.abs(deviceNow() - wanted()) > 1_500) shell(`date @${Math.floor(wanted() / 1000)}`);
    await sleep(3);
    return Math.abs(deviceNow() - wanted()) <= 1_500;
  }, 30);
  if (!isHeld) throw new Error("O emulador voltou o relógio sozinho");
}
