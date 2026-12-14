/*
 * Which resources an action shows.
 * Every project member sees what is attached. Editing the library and unlinking need edit rights (canEdit).
 */

export type ResourceRecord = {
  id: number;
  // Null once the owner removed it from their library or deleted their account.
  ownerId: string | null;
  title: string;
  url: string;
  description: string;
};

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
