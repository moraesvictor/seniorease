import type { CareEvent, CareHistoryType } from "@seniorease/domain";
import { formatInstant, previousDate } from "./format";

export type HistoryFilter = "all" | "medications" | "changes";

export const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "Tudo" },
  { value: "medications", label: "Remédios" },
  { value: "changes", label: "Mudanças" },
];

export interface HistoryDay {
  date: string;
  title: string;
  events: CareEvent[];
}

const ACTIVITY_TYPES: CareHistoryType[] = [
  "dose_confirmed",
  "dose_confirmation_late",
  "dose_undone",
  "dose_snoozed",
  "dose_claimed",
  "task_step_completed",
  "dose_unconfirmed",
];

export function matchesFilter({ type }: CareEvent, filter: HistoryFilter) {
  if (filter === "medications") return type.startsWith("dose_") || type.startsWith("medication_");
  if (filter === "changes") return !ACTIVITY_TYPES.includes(type);
  return true;
}

function localDate(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(instant));
}

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

function describeDose({ subject, scheduledFor, at, ...event }: CareEvent) {
  if (!scheduledFor) return subject;
  const timeZone = event.doseTimeZone ?? event.timeZone;
  const date = localDate(scheduledFor, timeZone);
  const suffix = date === localDate(at, event.timeZone) ? "" : ` de ${shortDate(date)}`;
  return `${subject} (${formatInstant(scheduledFor, timeZone)}${suffix})`;
}

export function describeEvent(event: CareEvent, personName: string) {
  const { type, actorName, actorIsPerson, subject } = event;
  const dose = describeDose(event);
  switch (type) {
    case "dose_unconfirmed":
      return `${dose}: não confirmado`;
    case "dose_confirmed":
      return `${actorName} confirmou ${dose}${actorIsPerson ? "" : ` no lugar de ${personName}`}`;
    case "dose_confirmation_late":
      return `A confirmação de ${dose} demorou a chegar do celular de ${personName}`;
    case "dose_undone":
      return `${actorName} desfez a confirmação de ${dose}`;
    case "dose_snoozed":
      return `${actorName} pediu para lembrar daqui a pouco: ${dose}`;
    case "dose_claimed":
      return `${actorName} avisou que vai ver: ${dose}`;
    case "task_step_completed":
      return `${actorName} concluiu um passo de ${subject}`;
    case "task_created":
      return `${actorName} criou uma atividade: ${subject}`;
    case "task_removed":
      return `${actorName} excluiu uma atividade: ${subject}`;
    case "medication_created":
      return `${actorName} cadastrou um remédio: ${subject}`;
    case "medication_updated":
      return `${actorName} mudou um remédio: ${subject}`;
    case "medication_removed":
      return `${actorName} removeu um remédio: ${subject}`;
    case "device_paired":
      return `Celular conectado: ${subject}`;
    case "device_removed":
      return `${actorName} desconectou um celular: ${subject}`;
    case "member_joined":
      return `${subject} entrou na rede de apoio`;
    case "member_removed":
      return actorName === subject ? `${subject} saiu da rede de apoio` : `${actorName} tirou ${subject} da rede de apoio`;
    case "network_updated":
      if (subject === "Ordem da rede de apoio") return `${actorName} mudou a ordem da rede de apoio`;
      return `${actorName} mudou a rede de apoio${subject && subject !== actorName ? `: ${subject}` : ""}`;
    case "time_zone_changed":
      return `${actorName} mudou o horário de ${personName} para: ${subject}`;
    default:
      return `${actorName} fez uma mudança${subject ? `: ${subject}` : ""}`;
  }
}

export function groupByDay(events: CareEvent[], today: string): HistoryDay[] {
  const days: HistoryDay[] = [];
  for (const event of events) {
    const date = localDate(event.at, event.timeZone);
    const last = days[days.length - 1];
    if (last?.date === date) last.events.push(event);
    else days.push({ date, title: dayTitle(date, today), events: [event] });
  }
  return days;
}

export function dayTitle(date: string, today: string) {
  const day = new Date(`${date}T12:00:00.000Z`);
  const text = day.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  });
  if (date === today) return `Hoje, ${text}`;
  if (date === previousDate(today)) return `Ontem, ${text}`;
  const weekday = day.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${text}`;
}
