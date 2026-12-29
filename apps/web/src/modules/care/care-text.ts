import type { CareMember } from "@seniorease/domain";
import { ApiError } from "@/lib/api-client";

export function joinNames(names: string[], conjunction: "e" | "ou" = "e") {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${conjunction} ${names[names.length - 1]}`;
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function responsibleNames(network: CareMember[]) {
  return network.filter((member) => member.role === "responsible").map((member) => member.name);
}

export function caretakerSentence(network: CareMember[], subject: string) {
  const names = responsibleNames(network);
  if (names.length === 0) return `Sua rede de apoio cuida ${subject}.`;
  return `${joinNames(names)} ${names.length > 1 ? "cuidam" : "cuida"} ${subject}.`;
}

export function formatTime(time: string) {
  const [hours = "0", minutes = "00"] = time.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

const isSingular = (time: string) => Number(time.split(":")[0]) < 2;

export const atTime = (time: string) => `${isSingular(time) ? "à" : "às"} ${formatTime(time)}`;

export const ofTime = (time: string) => `${isSingular(time) ? "da" : "das"} ${formatTime(time)}`;

export function formatInstant(instant: string | Date, timeZone: string) {
  return formatTime(
    new Date(instant).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }),
  );
}

export function formatDate(date: string) {
  const text = new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .replace("-feira", "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function dateKey(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}

export function errorText(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return "Não foi possível conectar. Confira a internet e tente de novo.";
  if (error.status === 429) return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  if (error.status >= 500) return fallback;
  return error.message || fallback;
}
