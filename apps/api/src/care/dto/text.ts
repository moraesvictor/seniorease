import { Transform } from "class-transformer";

export function cleanText(value: unknown): unknown {
  return typeof value === "string" ? value.replaceAll("\u0000", "").trim() : value;
}

export const Trimmed = () => Transform(({ value }) => cleanText(value));

export const TrimmedList = () =>
  Transform(({ value }) => (Array.isArray(value) ? value.map(cleanText) : value));
