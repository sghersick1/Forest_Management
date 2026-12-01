/*
 * Link resource URL checks.
 */

export function isResourceUrl(value: string): boolean {
  return normalizeResourceUrl(value) !== null;
}

export function normalizeResourceUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  return trimmed;
}
