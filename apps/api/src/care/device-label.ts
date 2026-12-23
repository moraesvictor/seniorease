export function deviceLabel(userAgent: string | undefined): string {
  const agent = userAgent ?? "";
  if (/iPad/i.test(agent)) return "iPad";
  if (/iPhone/i.test(agent)) return "iPhone";
  if (/Android/i.test(agent)) return /Mobile/i.test(agent) ? "Celular Android" : "Tablet Android";
  if (/Windows|Macintosh|X11|CrOS/i.test(agent)) return "Computador";
  return "Celular";
}
