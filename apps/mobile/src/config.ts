import { version } from "../package.json";

const trimmed = (url: string) => url.replace(/\/+$/, "");

export const VERSION = version;
export const WEB_URL = trimmed(process.env.EXPO_PUBLIC_WEB_URL || "https://seniorease-web.onrender.com");
export const API_URL = trimmed(process.env.EXPO_PUBLIC_API_URL || "https://seniorease-api.onrender.com");
