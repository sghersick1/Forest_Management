/*
 * Rules for turning an action into a template and for filtering the library.
 */

import { DEFAULT_ACTION_NAME } from "@/app/lib/actions/action-title";

const templateDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export type TemplateListItem = {
  id: number;
  name: string;
};

// A blank untitled action has nothing worth saving. A synced action is already a use.
export function actionCanBecomeTemplate(
  action: { name: string; description: string; templateId: number | null },
  resourceLinkCount: number,
): boolean {
  if (action.templateId !== null) return false;
  const named = action.name.trim() !== "" && action.name !== DEFAULT_ACTION_NAME;
  const described = action.description.trim() !== "";
  return named || described || resourceLinkCount > 0;
}

// A list that started before a local create must keep that template.
// Rows already in the loaded list keep the loaded order.
export function mergeLoadedTemplates<T extends { id: number }>(
  loaded: readonly T[],
  current: readonly T[] | null,
): T[] {
  if (current === null) return [...loaded];
  const loadedIds = new Set(loaded.map((item) => item.id));
  const pending = current.filter((item) => !loadedIds.has(item.id));
  return [...pending, ...loaded];
}

// Blank query keeps every template. A query keeps case-insensitive name matches.
export function filterTemplatesBySearch<T extends TemplateListItem>(
  templates: readonly T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...templates];
  return templates.filter((item) => item.name.toLowerCase().includes(needle));
}

// Library dates read like Aug 8, 2027. UTC keeps the calendar day stable in tests.
export function formatTemplateDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return templateDateFormat.format(date);
}
