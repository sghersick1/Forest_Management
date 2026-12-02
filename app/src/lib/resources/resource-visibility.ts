/*
 * Who may open the library, edit a resource, or unlink it from an action.
 */

export type ResourceRecord = {
  id: number;
  ownerId: string;
  title: string;
  url: string;
  description: string;
};

export function canOpenResourceLibrary(canEdit: boolean): boolean {
  return canEdit;
}

export function canEditResource(
  resource: ResourceRecord,
  currentUserId: string | null,
): boolean {
  return currentUserId !== null && resource.ownerId === currentUserId;
}

export function canUnlinkResource(
  resource: ResourceRecord,
  currentUserId: string | null,
): boolean {
  return canEditResource(resource, currentUserId);
}

// Attached resources for one action, in attached-id order.
export function visibleActionResources(
  resources: readonly ResourceRecord[],
  attachedIds: readonly number[],
): ResourceRecord[] {
  const byId = new Map(resources.map((resource) => [resource.id, resource]));
  const visible: ResourceRecord[] = [];
  for (const id of attachedIds) {
    const resource = byId.get(id);
    if (resource) visible.push(resource);
  }
  return visible;
}
