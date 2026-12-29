import { formatTime } from "@/modules/care/family/format";

export interface TimeDraft {
  hour: string;
  minute: string;
}

export type PeriodId = "dawn" | "morning" | "afternoon" | "night";

interface Period {
  id: PeriodId;
  label: string;
  phrase: string;
  common: string[];
}

export const PERIODS: [Period, Period, Period, Period] = [
  { id: "dawn", label: "Madrugada", phrase: "da madrugada", common: [] },
  { id: "morning", label: "Manhã", phrase: "da manhã", common: ["06:00", "07:00", "08:00"] },
  { id: "afternoon", label: "Tarde", phrase: "da tarde", common: ["12:00", "14:00", "16:00"] },
  { id: "night", label: "Noite", phrase: "da noite", common: ["18:00", "20:00", "22:00"] },
];

const hourOf = (time: string) => Number(time.slice(0, 2));

export function toTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function periodOf(time: string): Period {
  return PERIODS[Math.floor(hourOf(time) / 6)] ?? PERIODS[0];
}

export function describeTime(time: string) {
  if (time === "00:00") return "0h (meia-noite)";
  if (time === "12:00") return "12h (meio-dia)";
  const hour = hourOf(time);
  const { phrase } = periodOf(time);
  if (hour <= 12) return `${formatTime(time)} ${phrase}`;
  return `${formatTime(time)} (${formatTime(toTime(hour - 12, Number(time.slice(3))))} ${phrase})`;
}

export function twelveHoursApart(time: string) {
  const hour = hourOf(time) % 12;
  const minute = Number(time.slice(3));
  return [toTime(hour, minute), toTime(hour + 12, minute)];
}

export type DraftReading = { time: string } | { problem: string };

export function readDraft({ hour, minute }: TimeDraft): DraftReading {
  if (!hour) return { problem: "Escreva a hora, de 0 a 23." };
  if (Number(hour) > 23) return { problem: "A hora vai de 0 a 23. Para meia-noite, escreva 0." };
  if (Number(minute) > 59) return { problem: "Os minutos vão de 0 a 59." };
  return { time: toTime(Number(hour), Number(minute)) };
}

export function isDraftEmpty({ hour, minute }: TimeDraft) {
  return !hour && !minute;
}

export function draftProblem(draft: TimeDraft | null, chosen: string[]) {
  if (!draft || isDraftEmpty(draft)) return null;
  const reading = readDraft(draft);
  if ("problem" in reading) return `Falta terminar o outro horário. ${reading.problem} Se não quiser, toque em "Cancelar horário".`;
  if (chosen.includes(reading.time)) return null;
  const time = formatTime(reading.time);
  return `Você escreveu ${time}, mas ainda não adicionou. Toque em "Adicionar ${time}" ou em "Cancelar horário".`;
}
