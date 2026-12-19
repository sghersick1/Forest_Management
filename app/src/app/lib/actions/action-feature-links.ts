/*
 * Membership of features on one action.
 * The displayed ids follow the feature list, not the link insert order.
 */

export type ActionFeatureLink = {
  actionId: number;
  featureId: string;
};

// Feature ids linked to this action, in feature-list order. Missing features are left out.
export function linkedFeatureIds(
  links: readonly ActionFeatureLink[],
  actionId: number | null,
  featureIds: readonly string[],
): string[] {
  if (actionId === null) return [];
  const linked = new Set<string>();
  for (const link of links) {
    if (link.actionId === actionId) linked.add(link.featureId);
  }
  return featureIds.filter((id) => linked.has(id));
}

// Selected action wins. Hover only previews links while the list is open (nothing selected).
export function highlightedFeatureIds(
  links: readonly ActionFeatureLink[],
  selectedAction: number | null,
  hoverAction: number | null,
  featureIds: readonly string[],
): string[] {
  return linkedFeatureIds(links, selectedAction ?? hoverAction, featureIds);
}

// Adds the link, or removes it when it is already there.
export function linksAfterToggle(
  links: readonly ActionFeatureLink[],
  actionId: number,
  featureId: string,
): { links: ActionFeatureLink[]; linked: boolean } {
  const index = links.findIndex(
    (link) => link.actionId === actionId && link.featureId === featureId,
  );
  if (index >= 0) {
    return {
      links: links.filter((_, item) => item !== index),
      linked: false,
    };
  }
  return {
    links: [...links, { actionId, featureId }],
    linked: true,
  };
}

// Actions linked to this feature, in the project's action order.
export function actionsForFeature<T extends { id: number }>(
  actions: readonly T[],
  links: readonly ActionFeatureLink[],
  featureId: string,
): T[] {
  const ids = new Set(links.filter((link) => link.featureId === featureId).map((link) => link.actionId));
  return actions.filter((action) => ids.has(action.id));
}
