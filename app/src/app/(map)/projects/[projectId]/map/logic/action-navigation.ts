/*
 * Previous and next actions inside the currently visible (filtered) list.
 */

export function adjacentVisibleActions<T extends { id: number }>(
  visible: readonly T[],
  selectedId: number | null,
): { previous: T | undefined; next: T | undefined } {
  const selectedIndex = visible.findIndex((action) => action.id === selectedId);
  return {
    previous: selectedIndex > 0 ? visible[selectedIndex - 1] : undefined,
    next: selectedIndex >= 0 ? visible[selectedIndex + 1] : undefined,
  };
}
