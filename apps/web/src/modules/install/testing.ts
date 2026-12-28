import { CAPTURE_SCRIPT, type InstallPromptEvent } from "./install-state";

const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";

export const AGENTS = {
  androidChrome: `${ANDROID} Chrome/140.0.0.0 Mobile Safari/537.36`,
  androidSamsung: `${ANDROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
  androidFirefox: "Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0",
  androidInstagram: `${ANDROID} Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 390.0.0.0 Android`,
  androidWindow: "Mozilla/5.0 (Linux; Android 15; SM-A155M; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36",
  androidTablet: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  iphoneSafari: `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`,
  iphoneChrome: `${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`,
  iphoneWhatsApp: `${IPHONE} Mobile/15E148 WhatsApp/25.1`,
  iphoneWindow: `${IPHONE} Mobile/15E148`,
  mac: `${MAC} Version/26.0 Safari/605.1.15`,
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
};

const CHANGED = ["userAgent", "maxTouchPoints", "standalone"] as const;

function define(name: (typeof CHANGED)[number], value: unknown) {
  Object.defineProperty(window.navigator, name, { value, configurable: true });
}

export function pretendAgent(agent: keyof typeof AGENTS, maxTouchPoints = 5) {
  define("userAgent", AGENTS[agent]);
  define("maxTouchPoints", maxTouchPoints);
}

export const openFromIcon = () => define("standalone", true);

export function resetInstall() {
  for (const name of CHANGED) Reflect.deleteProperty(window.navigator, name);
  delete window.seniorEaseInstall;
  window.localStorage.clear();
}

export function startCapture() {
  new Function(CAPTURE_SCRIPT)();
}

export function offerInstall(outcome: "accepted" | "dismissed") {
  const calls: string[] = [];
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: async () => void calls.push("prompt"),
    userChoice: Promise.resolve({ outcome }),
  }) as InstallPromptEvent;
  window.dispatchEvent(event);
  return { event, calls };
}
