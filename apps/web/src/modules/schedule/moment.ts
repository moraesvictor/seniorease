import { describeTime, draftProblem, type TimeDraft } from "./time";

export interface Moment {
  day: "none" | "near" | "other";
  date: string;
  time: string | null;
  draft: TimeDraft | null;
}

export const NO_MOMENT: Moment = { day: "none", date: "", time: null, draft: null };

export function localDate(daysAhead = 0) {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead);
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(day);
}

export function describeDate(date: string) {
  const day = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime())) return "";
  const year = date.slice(0, 4) === localDate().slice(0, 4) ? undefined : "numeric";
  return day.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year, timeZone: "UTC" });
}

export function describeMoment({ day, date, time }: Moment) {
  if (day === "none") return "Sem data marcada.";
  const when = describeDate(date);
  if (!when) return "Falta escolher o dia.";
  return time ? `Marcado para ${when}, às ${describeTime(time)}.` : `${when[0]!.toUpperCase()}${when.slice(1)}. Falta escolher a hora.`;
}

export function readMoment({ day, date, time, draft }: Moment): { problem: string } | { reminderAt: Date | null } {
  if (day === "none") return { reminderAt: null };
  if (!describeDate(date)) return { problem: 'Escolha o dia ou toque em "Sem data".' };
  const pending = draftProblem(draft, time ? [time] : []);
  if (pending) return { problem: pending };
  if (!time) return { problem: 'Escolha a hora ou toque em "Sem data".' };
  return { reminderAt: new Date(`${date}T${time}`) };
}
