/*
 * Required resource titles.
 */

export function isResourceTitle(value: string): boolean {
  return normalizeResourceTitle(value) !== null;
}

export function normalizeResourceTitle(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed;
}
