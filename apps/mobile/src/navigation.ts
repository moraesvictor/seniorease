export type Destination = "inside" | "outside" | "blocked";

export function originOf(url: string): string | null {
  const match = /^(https?):\/\/([^/?#@\\]+)(?:[/?#]|$)/i.exec(url);
  if (!match) return null;
  const scheme = match[1]!.toLowerCase();
  const host = match[2]!.toLowerCase().replace(scheme === "https" ? /:443$/ : /:80$/, "");
  return `${scheme}://${host}`;
}

export function destinationOf(url: string, site: string): Destination {
  const origin = originOf(url);
  if (origin !== null && origin === originOf(site)) return "inside";
  if (url === "about:blank") return "inside";
  if (origin === "https://accounts.google.com") return "blocked";
  return origin?.startsWith("https:") || /^(tel|mailto):/i.test(url) ? "outside" : "blocked";
}
