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
  { timeZone: "America/Eirunepe", label: "Horário de Eirunepé" },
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
  { timeZone: "Atlantic/Azores", label: "Horário dos Açores" },
  { timeZone: "Australia/Adelaide", label: "Horário de Adelaide" },
  { timeZone: "Europe/Amsterdam", label: "Horário de Amsterdã" },
  { timeZone: "America/Anchorage", label: "Horário de Anchorage" },
  { timeZone: "America/Asuncion", label: "Horário de Assunção" },
  { timeZone: "Europe/Athens", label: "Horário de Atenas" },
  { timeZone: "Pacific/Auckland", label: "Horário de Auckland" },
  { timeZone: "Asia/Beirut", label: "Horário de Beirute" },
  { timeZone: "Europe/Berlin", label: "Horário de Berlim" },
  { timeZone: "Africa/Bissau", label: "Horário de Bissau" },
  { timeZone: "America/Bogota", label: "Horário de Bogotá" },
  { timeZone: "Australia/Brisbane", label: "Horário de Brisbane" },
  { timeZone: "Europe/Brussels", label: "Horário de Bruxelas" },
  { timeZone: "Europe/Bucharest", label: "Horário de Bucareste" },
  { timeZone: "Europe/Budapest", label: "Horário de Budapeste" },
  { timeZone: "America/Argentina/Buenos_Aires", label: "Horário de Buenos Aires" },
  { timeZone: "America/Cayenne", label: "Horário de Caiena" },
  { timeZone: "Africa/Cairo", label: "Horário do Cairo" },
  { timeZone: "America/Edmonton", label: "Horário de Calgary" },
  { timeZone: "Atlantic/Canary", label: "Horário das Canárias" },
  { timeZone: "America/Cancun", label: "Horário de Cancún" },
  { timeZone: "America/Caracas", label: "Horário de Caracas" },
  { timeZone: "Africa/Casablanca", label: "Horário de Casablanca" },
  { timeZone: "America/Chicago", label: "Horário de Chicago" },
  { timeZone: "America/Mexico_City", label: "Horário da Cidade do México" },
  { timeZone: "Europe/Copenhagen", label: "Horário de Copenhague" },
  { timeZone: "America/Denver", label: "Horário de Denver" },
  { timeZone: "Asia/Dili", label: "Horário de Díli" },
  { timeZone: "Asia/Dubai", label: "Horário de Dubai" },
  { timeZone: "Europe/Dublin", label: "Horário de Dublin" },
  { timeZone: "Europe/Stockholm", label: "Horário de Estocolmo" },
  { timeZone: "America/Guyana", label: "Horário de Georgetown" },
  { timeZone: "America/Halifax", label: "Horário de Halifax" },
  { timeZone: "America/Havana", label: "Horário de Havana" },
  { timeZone: "Europe/Helsinki", label: "Horário de Helsinque" },
  { timeZone: "Pacific/Honolulu", label: "Horário de Honolulu" },
  { timeZone: "Europe/Istanbul", label: "Horário de Istambul" },
  { timeZone: "Asia/Jerusalem", label: "Horário de Jerusalém" },
  { timeZone: "Africa/Johannesburg", label: "Horário de Joanesburgo" },
  { timeZone: "America/La_Paz", label: "Horário de La Paz" },
  { timeZone: "America/Lima", label: "Horário de Lima" },
  { timeZone: "Europe/Lisbon", label: "Horário de Lisboa" },
  { timeZone: "Europe/London", label: "Horário de Londres" },
  { timeZone: "America/Los_Angeles", label: "Horário de Los Angeles" },
  { timeZone: "Africa/Luanda", label: "Horário de Luanda" },
  { timeZone: "Europe/Luxembourg", label: "Horário de Luxemburgo" },
  { timeZone: "Europe/Madrid", label: "Horário de Madri" },
  { timeZone: "Africa/Maputo", label: "Horário de Maputo" },
  { timeZone: "America/New_York", label: "Horário de Miami e Nova York" },
  { timeZone: "America/Montevideo", label: "Horário de Montevidéu" },
  { timeZone: "Europe/Moscow", label: "Horário de Moscou" },
  { timeZone: "Asia/Kolkata", label: "Horário de Nova Délhi" },
  { timeZone: "Europe/Oslo", label: "Horário de Oslo" },
  { timeZone: "America/Panama", label: "Horário do Panamá" },
  { timeZone: "America/Paramaribo", label: "Horário de Paramaribo" },
  { timeZone: "Europe/Paris", label: "Horário de Paris" },
  { timeZone: "Asia/Shanghai", label: "Horário de Pequim" },
  { timeZone: "Australia/Perth", label: "Horário de Perth" },
  { timeZone: "America/Phoenix", label: "Horário de Phoenix" },
  { timeZone: "America/Port-au-Prince", label: "Horário de Porto Príncipe" },
  { timeZone: "Europe/Prague", label: "Horário de Praga" },
  { timeZone: "Atlantic/Cape_Verde", label: "Horário de Praia, Cabo Verde" },
  { timeZone: "America/Punta_Arenas", label: "Horário de Punta Arenas" },
  { timeZone: "America/Guayaquil", label: "Horário de Quito" },
  { timeZone: "Europe/Rome", label: "Horário de Roma" },
  { timeZone: "America/Costa_Rica", label: "Horário de San José, Costa Rica" },
  { timeZone: "America/Santiago", label: "Horário de Santiago" },
  { timeZone: "America/Santo_Domingo", label: "Horário de Santo Domingo" },
  { timeZone: "Africa/Sao_Tome", label: "Horário de São Tomé" },
  { timeZone: "Asia/Seoul", label: "Horário de Seul" },
  { timeZone: "Asia/Singapore", label: "Horário de Singapura" },
  { timeZone: "Australia/Sydney", label: "Horário de Sydney" },
  { timeZone: "America/Tijuana", label: "Horário de Tijuana" },
  { timeZone: "Asia/Tokyo", label: "Horário de Tóquio" },
  { timeZone: "America/Toronto", label: "Horário de Toronto" },
  { timeZone: "America/Vancouver", label: "Horário de Vancouver" },
  { timeZone: "Europe/Warsaw", label: "Horário de Varsóvia" },
  { timeZone: "Europe/Vienna", label: "Horário de Viena" },
  { timeZone: "America/Winnipeg", label: "Horário de Winnipeg" },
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
