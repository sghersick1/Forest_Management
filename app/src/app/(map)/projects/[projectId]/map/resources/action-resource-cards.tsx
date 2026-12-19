"use client";

/*
 * Link resources attached to the open action.
 */

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import {
  linkedResourceIds,
} from "@/app/lib/resources/action-resource-links";
import { isResourceUrl } from "@/app/lib/resources/resource-url";
import { visibleActionResources } from "@/app/lib/resources/resource-visibility";
import type { ProjectResource } from "@/app/lib/resources/resources";
import { useMap } from "../shared/map-context";
import { ResourceOptionsMenu } from "./resource-options-menu";

const cardClassName =
  "relative flex items-center gap-2 rounded-[8px] bg-surface-canvas px-4 py-2 shadow-[inset_0_0_0_1px_var(--border-map),0_1px_4px_rgb(12_12_13/5%)]";

// Same box for idle and edit so the title does not jump. 18px type in a 20px border box.
const resourceTitleClassName =
  "template-body-medium-emphasized box-border block h-5 max-h-5 min-h-5 w-full min-w-0 truncate rounded-[4px] border px-0 text-left whitespace-nowrap text-text-primary outline-none";

export function ActionResourceCards() {
  const {
    resources,
    actionResourceLinks,
    selectedAction,
    actions,
    canEdit,
    currentUserId,
    renameResource,
    unlinkResource,
  } = useMap();
  const [menu, setMenu] = useState<{ resource: ProjectResource; x: number; y: number } | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);

  if (selectedAction === null) return null;

  const synced = actions.some((action) => action.id === selectedAction && action.templateId !== null);
  const attachedIds = linkedResourceIds(actionResourceLinks, selectedAction);
  const cards = visibleActionResources(resources, attachedIds);
  if (cards.length === 0) return null;

  function canManage(resource: ProjectResource) {
    return canEdit && !synced && currentUserId !== null && resource.ownerId === currentUserId;
  }

  return (
    <section aria-label="Action resources" className="mt-4 space-y-2">
      {cards.map((resource) => {
        const manage = canManage(resource);
        const renaming = renamingId === resource.id;
        const hasLink = isResourceUrl(resource.url);

        function openMenu(event: MouseEvent) {
          if (!manage) return;
          event.preventDefault();
          event.stopPropagation();
          setMenu({ resource, x: event.clientX, y: event.clientY });
        }

        function openLink(event: MouseEvent) {
          if (renaming || !hasLink) return;
          if (event.defaultPrevented) return;
          if (event.button !== 0) return;
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          window.open(resource.url, "_blank", "noopener,noreferrer");
        }

        return (
          <div
            key={resource.id}
            data-testid="action-resource-card"
            role={hasLink && !renaming ? "link" : undefined}
            tabIndex={hasLink && !renaming ? 0 : undefined}
            aria-label={hasLink ? resource.title : undefined}
            className={`${cardClassName}${hasLink && !renaming ? " cursor-pointer hover:bg-surface-translucent-placeholder-2" : ""}`}
            onClick={openLink}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
              if (!hasLink || renaming) return;
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              window.open(resource.url, "_blank", "noopener,noreferrer");
            }}
            onContextMenu={openMenu}
          >
            <span
              aria-hidden="true"
              className="size-[18px] shrink-0 bg-text-tertiary [mask-image:url(/icons/map/link.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0">
              <div className="min-w-0 w-full">
                {renaming ? (
                  <ResourceTitleInput
                    value={resource.title}
                    onCommit={(title) => {
                      renameResource(resource.id, title);
                      setRenamingId(null);
                    }}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <div className={`${resourceTitleClassName} select-none border-transparent bg-transparent`}>
                    {resource.title}
                  </div>
                )}
              </div>
              <p className="template-label-compact truncate text-text-tertiary">{resource.url}</p>
            </div>
          </div>
        );
      })}
      {menu ? (
        <ResourceOptionsMenu
          x={menu.x}
          y={menu.y}
          onRename={() => setRenamingId(menu.resource.id)}
          onDelete={() => unlinkResource(menu.resource.id)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </section>
  );
}

function ResourceTitleInput({
  value,
  onCommit,
  onCancel,
}: {
  value: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const canceling = useRef(false);
  const committed = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);

  function commit(next: string) {
    if (committed.current) return;
    committed.current = true;
    if (canceling.current) {
      canceling.current = false;
      onCancel();
      return;
    }
    const title = next.trim();
    if (!title || title === value) {
      onCancel();
      return;
    }
    onCommit(title);
  }

  return (
    <input
      ref={inputRef}
      aria-label="Resource title"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onBlur={(event) => commit(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          canceling.current = true;
          event.currentTarget.blur();
        }
      }}
      className={`${resourceTitleClassName} cursor-text border-border-selected bg-surface-canvas`}
    />
  );
}
