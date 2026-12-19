/*
 * Membership of resources on one action, plus library search helpers.
 */

export type ActionResourceLink = {
  actionId: number;
  resourceId: number;
};

export type LibraryResource = {
  id: number;
  title: string;
};

export type LibraryResourceItem = LibraryResource & {
  attached: boolean;
};

// Resource ids linked to this action, in link order.
export function linkedResourceIds(
  links: readonly ActionResourceLink[],
  actionId: number | null,
): number[] {
  if (actionId === null) return [];
  const ids: number[] = [];
  for (const link of links) {
    if (link.actionId === actionId) ids.push(link.resourceId);
  }
  return ids;
}

// Adds the link when it is missing. A second attach is a no-op.
export function linksAfterAttach(
  links: readonly ActionResourceLink[],
  actionId: number,
  resourceId: number,
): ActionResourceLink[] {
  if (links.some((link) => link.actionId === actionId && link.resourceId === resourceId)) {
    return [...links];
  }
  return [...links, { actionId, resourceId }];
}

// Removes the link for one action. Other actions keep the same resource.
export function linksAfterUnlink(
  links: readonly ActionResourceLink[],
  actionId: number,
  resourceId: number,
): ActionResourceLink[] {
  return links.filter(
    (link) => !(link.actionId === actionId && link.resourceId === resourceId),
  );
}

// Case-insensitive title filter. Blank query keeps the full library.
export function filterLibraryBySearch(
  library: readonly LibraryResource[],
  query: string,
): LibraryResource[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...library];
  return library.filter((item) => item.title.toLowerCase().includes(needle));
}

// Marks which library rows are already on the open action.
export function libraryItemsWithAttached(
  library: readonly LibraryResource[],
  links: readonly ActionResourceLink[],
  actionId: number | null,
): LibraryResourceItem[] {
  const attached = new Set(linkedResourceIds(links, actionId));
  return library.map((item) => ({
    ...item,
    attached: attached.has(item.id),
  }));
}
