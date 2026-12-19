/*
 * Action title shown in the details editor.
 * Storage keeps a nonblank default; the editor shows that as empty.
 */

export const DEFAULT_ACTION_NAME = "Untitled action";

// Empty field for the stored default. Any other name shows as-is.
export function actionTitleForEditor(name: string): string {
  return name === DEFAULT_ACTION_NAME ? "" : name;
}

// Null means keep the saved name. Blank and cancel paths do not write.
export function actionTitleRename(draft: string, displayedTitle: string): string | null {
  const next = draft.trim();
  if (!next || next === displayedTitle) return null;
  return next;
}
