"use client";

/*
 * Link resources attached to the open action.
 */

import {
  linkedResourceIds,
} from "@/lib/resources/action-resource-links";
import { isResourceUrl } from "@/lib/resources/resource-url";
import {
  canUnlinkResource,
  visibleActionResources,
} from "@/lib/resources/resource-visibility";
import { useMap } from "../state/map-context";

export function ActionResourceCards() {
  const {
    resources,
    actionResourceLinks,
    selectedAction,
    currentUserId,
    unlinkResource,
  } = useMap();

  if (selectedAction === null) return null;

  const attachedIds = linkedResourceIds(actionResourceLinks, selectedAction);
  const cards = visibleActionResources(resources, attachedIds);
  if (cards.length === 0) return null;

  return (
    <section aria-label="Action resources" className="mt-4 space-y-2">
      {cards.map((resource) => {
        const canUnlink = canUnlinkResource(resource, currentUserId);
        return (
          <div
            key={resource.id}
            data-testid="action-resource-card"
            className="relative rounded-[8px] border border-border-map bg-surface-canvas px-3 py-3 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.06)]"
          >
            {isResourceUrl(resource.url) ? (
              <a
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                className="template-body-medium-emphasized block truncate text-text-primary hover:underline"
              >
                {resource.title}
              </a>
            ) : (
              <span className="template-body-medium-emphasized block truncate text-text-primary">
                {resource.title}
              </span>
            )}
            <p className="template-body-small mt-0.5 truncate text-text-tertiary">{resource.url}</p>
            {canUnlink ? (
              <button
                type="button"
                aria-label="Unlink resource"
                onClick={() => unlinkResource(resource.id)}
                className="absolute top-2 right-2 flex size-6 cursor-pointer items-center justify-center rounded-full text-text-tertiary hover:bg-surface-translucent-placeholder-2 hover:text-text-primary"
              >
                <span
                  aria-hidden="true"
                  className="size-3.5 bg-current mask-[url(/icons/map/action-close.svg)] mask-center mask-no-repeat mask-size-contain"
                />
              </button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
