import type { Dose, DoseActor, MedicationInput } from "@seniorease/domain";
import { ApiError } from "@/lib/api-client";

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const TWELVE_HOURS = 12 * 60 * 60 * 1000;

export function plainName(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function sameName(typed: string, name: string) {
  return plainName(typed) === plainName(name);
}

function joinList(items: string[]) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

export function everyDay() {
  return [...ALL_DAYS];
}

export function isEveryDay(weekdays: number[]) {
  return ALL_DAYS.every((day) => weekdays.includes(day));
}

export function formatTime(time: string) {
  const [hour = "", minute = "00"] = time.split(":");
  return `${Number(hour)}h${minute === "00" ? "" : minute}`;
}

export function spokenTime({ time }: Pick<Dose, "time">, isYesterday: boolean) {
  return `${formatTime(time)}${isYesterday ? " de ontem" : ""}`;
}

export function formatTimes(times: string[]) {
  return joinList([...times].sort().map(formatTime));
}

export function formatWeekdays(weekdays: number[]) {
  if (isEveryDay(weekdays)) return "Todos os dias";
  const text = joinList([...weekdays].sort().map((day) => (WEEKDAYS[day] ?? "").toLowerCase()));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatInstant(instant: string | number | Date, timeZone?: string) {
  const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });
  return formatTime(time.format(new Date(instant)));
}

export function formatDateTime(instant: string | Date) {
  const date = new Date(instant);
  const day = date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return `${day}, às ${formatInstant(date)}`;
}

export function previousDate(date: string) {
  const day = new Date(`${date}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export function describeActor(actor: DoseActor, myUserId: string, date: string, timeZone: string) {
  const at = new Date(actor.at);
  const actedOn = new Intl.DateTimeFormat("en-CA", { timeZone }).format(at);
  const [, month, day] = actedOn.split("-");
  const when = `${actedOn === date ? "" : `${day}/${month} às `}${formatInstant(at, timeZone)}`;
  return `${actor.userId === myUserId ? "você" : actor.name}, ${when}`;
}

export function isRecent(instant: string, now = Date.now()) {
  return now - new Date(instant).getTime() < TWELVE_HOURS;
}

export function validateMedication(input: MedicationInput) {
  if (!input.name.trim()) return "Escreva o nome do remédio.";
  if (!input.instructions.trim()) return "Escreva quanto tomar, como está na receita.";
  if (input.times.length === 0) return "Escolha pelo menos um horário.";
  if (input.times.length > 12) return "Escolha até 12 horários por dia.";
  if (input.weekdays.length === 0) return "Escolha pelo menos um dia da semana.";
  return null;
}

export function normalizeMedication(input: MedicationInput): MedicationInput {
  return {
    name: input.name.trim(),
    instructions: input.instructions.trim(),
    times: [...new Set(input.times)].sort(),
    weekdays: [...new Set(input.weekdays)].sort(),
  };
}

export function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return "Não foi possível conectar. Verifique a internet e tente de novo.";
  if (error.status === 401) return "Sua sessão terminou. Saia e entre de novo.";
  if (error.status === 429) return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
  if (error.status >= 500) return "O SeniorEase está com um problema agora. Tente de novo em alguns minutos.";
  return error.message;
}
