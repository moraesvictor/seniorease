export type InstallCase = "ios-safari" | "ios-other" | "android-chrome" | "android-other" | "in-app" | "computer";
export type InstallDevice = "iPhone" | "iPad" | "Android" | "computer";

export interface InstallPlace {
  way: InstallCase;
  device: InstallDevice;
}

type Browser = Pick<Navigator, "userAgent" | "maxTouchPoints">;

const IN_APP =
  /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Messenger|MicroMessenger|Snapchat|TikTok|musical_ly|BytedanceWebview|Twitter|LinkedInApp|Pinterest|Telegram|\bLine\/|\bGSA\//i;
const ANDROID_WINDOW = /; wv\)/;
const OTHER_ON_IOS = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser/;
const OTHER_ON_ANDROID = /SamsungBrowser|Firefox|EdgA|OPR\/|OPT\/|DuckDuckGo|YaBrowser|UCBrowser|MiuiBrowser|HuaweiBrowser|Vivaldi/;

function findDevice({ userAgent, maxTouchPoints }: Browser): InstallDevice {
  if (/iPhone|iPod/.test(userAgent)) return "iPhone";
  if (/iPad/.test(userAgent)) return "iPad";
  if (/Android/.test(userAgent)) return "Android";
  if (maxTouchPoints > 1 && /Macintosh/.test(userAgent)) return "iPad";
  if (maxTouchPoints > 1 && /X11; Linux/.test(userAgent)) return "Android";
  return "computer";
}

function findWay(device: InstallDevice, userAgent: string): InstallCase {
  if (device === "computer") return "computer";
  if (IN_APP.test(userAgent)) return "in-app";
  if (device === "Android") {
    if (ANDROID_WINDOW.test(userAgent)) return "in-app";
    return /Chrome\//.test(userAgent) && !OTHER_ON_ANDROID.test(userAgent) ? "android-chrome" : "android-other";
  }
  if (OTHER_ON_IOS.test(userAgent)) return "ios-other";
  return /Safari\//.test(userAgent) ? "ios-safari" : "in-app";
}

export function detectPlace(browser: Browser): InstallPlace {
  const device = findDevice(browser);
  return { device, way: findWay(device, browser.userAgent) };
}

export const isApple = (device: InstallDevice) => device === "iPhone" || device === "iPad";
