export interface TimeZoneOption {
  timeZone: string;
  label: string;
}

export const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

export const BRAZILIAN_TIME_ZONES: TimeZoneOption[] = [
  { timeZone: DEFAULT_TIME_ZONE, label: "Horário de Brasília" },
  { timeZone: "America/Belem", label: "Horário de Belém" },
  { timeZone: "America/Boa_Vista", label: "Horário de Boa Vista" },
  { timeZone: "America/Campo_Grande", label: "Horário de Campo Grande" },
  { timeZone: "America/Cuiaba", label: "Horário de Cuiabá" },
  { timeZone: "America/Noronha", label: "Horário de Fernando de Noronha" },
  { timeZone: "America/Fortaleza", label: "Horário de Fortaleza" },
  { timeZone: "America/Maceio", label: "Horário de Maceió" },
  { timeZone: "America/Manaus", label: "Horário de Manaus" },
  { timeZone: "America/Araguaina", label: "Horário de Palmas" },
  { timeZone: "America/Porto_Velho", label: "Horário de Porto Velho" },
  { timeZone: "America/Recife", label: "Horário do Recife" },
  { timeZone: "America/Rio_Branco", label: "Horário de Rio Branco" },
  { timeZone: "America/Bahia", label: "Horário de Salvador" },
  { timeZone: "America/Santarem", label: "Horário de Santarém" },
];

export const OTHER_TIME_ZONES: TimeZoneOption[] = [
  { timeZone: "America/Asuncion", label: "Horário de Assunção" },
  { timeZone: "Europe/Berlin", label: "Horário de Berlim" },
  { timeZone: "America/Bogota", label: "Horário de Bogotá" },
  { timeZone: "Europe/Brussels", label: "Horário de Bruxelas" },
  { timeZone: "America/Argentina/Buenos_Aires", label: "Horário de Buenos Aires" },
  { timeZone: "America/Caracas", label: "Horário de Caracas" },
  { timeZone: "America/Chicago", label: "Horário de Chicago" },
  { timeZone: "America/Denver", label: "Horário de Denver" },
  { timeZone: "Europe/Dublin", label: "Horário de Dublin" },
  { timeZone: "America/La_Paz", label: "Horário de La Paz" },
  { timeZone: "America/Lima", label: "Horário de Lima" },
  { timeZone: "Europe/Lisbon", label: "Horário de Lisboa" },
  { timeZone: "Europe/London", label: "Horário de Londres" },
  { timeZone: "America/Los_Angeles", label: "Horário de Los Angeles" },
  { timeZone: "Africa/Luanda", label: "Horário de Luanda" },
  { timeZone: "Europe/Madrid", label: "Horário de Madri" },
  { timeZone: "Africa/Maputo", label: "Horário de Maputo" },
  { timeZone: "America/New_York", label: "Horário de Miami e Nova York" },
  { timeZone: "America/Montevideo", label: "Horário de Montevidéu" },
  { timeZone: "Europe/Paris", label: "Horário de Paris" },
  { timeZone: "Atlantic/Cape_Verde", label: "Horário de Praia, Cabo Verde" },
  { timeZone: "Europe/Rome", label: "Horário de Roma" },
  { timeZone: "America/Santiago", label: "Horário de Santiago" },
  { timeZone: "Australia/Sydney", label: "Horário de Sydney" },
  { timeZone: "Asia/Tokyo", label: "Horário de Tóquio" },
  { timeZone: "America/Toronto", label: "Horário de Toronto" },
  { timeZone: "Atlantic/Azores", label: "Horário dos Açores" },
  { timeZone: "Europe/Zurich", label: "Horário de Zurique" },
];

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?!Etc\/)[A-Z][A-Za-z_]+(\/[A-Z][A-Za-z_-]+){1,2}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function timeZoneLabel(timeZone: string): string {
  const known = [...BRAZILIAN_TIME_ZONES, ...OTHER_TIME_ZONES].find((option) => option.timeZone === timeZone);
  return known?.label ?? `Horário de ${timeZone.split("/").pop()!.replaceAll("_", " ")}`;
}
