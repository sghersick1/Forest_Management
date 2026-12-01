"use client";

/*
 * Details for the selected action.
 * The right sidebar shows this in place of the action list.
 */

import Image from "next/image";
import { useRef, useState } from "react";
import { ParagraphField } from "@/app/components/texts/paragraph-field";
import { keepMapSelection } from "@/app/components/texts/text-field-change";
import { actionTitleForEditor, actionTitleRename } from "@/lib/actions/action-title";
import { useMap } from "../state/map-context";
import { useActionEdits } from "../state/action-edits";
import { ActionResourceCards } from "./action-resource-cards";
import { ActionStatusButton } from "./action-status";
import { FeatureListRow } from "./feature-list-row";
import { ResourcesLibrary } from "./resources-library";

const toolButtonClass =
  "flex size-6 shrink-0 items-center justify-center rounded-full text-text-tertiary focus-visible:outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-selected";

const titleClass =
  "template-body-large block w-full whitespace-pre-wrap [overflow-wrap:anywhere]";

const descriptionClass =
  "template-body-medium-paragraph block w-full resize-none overflow-hidden border-0 bg-transparent text-left whitespace-pre-wrap [overflow-wrap:anywhere] text-text-secondary outline-none placeholder:text-text-tertiary field-sizing-content";

// Controls stay above the scrollable action text or linked features.
export function ActionDetails({
  renameNewAction,
  setRenameNewAction,
}: {
  renameNewAction: number | null;
  setRenameNewAction: (id: number | null) => void;
}) {
  const {
    actions,
    features,
    selectedAction,
    linking,
    setLinking,
    setSelectedAction,
    linkedFeatureIds,
    toggleLinkedFeature,
    hoverFeature,
    setHoverFeature,
    setStatusAction,
    canEdit,
  } = useMap();
  const { renameAction, describeAction } = useActionEdits();
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesButtonRef = useRef<HTMLButtonElement>(null);
  const cancelTitle = useRef(false);

  if (selectedAction === null) return null;

  const action = actions.find((item) => item.id === selectedAction);
  if (!action) return null;

  // Older and newly created actions use this nonblank default in storage.
  const title = actionTitleForEditor(action.name);

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-neutral">
      <div className="flex shrink-0 items-center gap-1 px-4 py-3">
        <ActionStatusButton
          status={action.status}
          onStatus={(status) => setStatusAction(action.id, status)}
          showLabel
        />
        {canEdit ? (
          <>
            <button
              ref={resourcesButtonRef}
              type="button"
              aria-label="Resources"
              aria-pressed={resourcesOpen}
              onClick={() => setResourcesOpen((open) => !open)}
              className={`${toolButtonClass} action-detail-pill cursor-pointer bg-surface-canvas aria-pressed:bg-surface-action-linked`}
            >
              <Image src="/icons/map/action-resources.svg" alt="" width={14} height={14} />
            </button>
            <button
              type="button"
              aria-label="Link features"
              aria-pressed={linking}
              onClick={() => setLinking(!linking)}
              className={`${toolButtonClass} action-detail-pill cursor-pointer bg-surface-canvas aria-pressed:bg-surface-action-linked`}
            >
              <Image src="/icons/map/action-link-features.svg" alt="" width={16} height={16} />
            </button>
          </>
        ) : null}
        <button type="button" aria-label="Close action" onClick={() => setSelectedAction(null)} className="ml-auto flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-primary hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected">
          <span aria-hidden="true" className="size-[18px] bg-current mask-[url(/icons/map/action-close.svg)] mask-center mask-no-repeat mask-size-contain" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
        {canEdit ? (
          <textarea
            aria-label="Action name"
            placeholder="Action title"
            rows={1}
            autoFocus={renameNewAction === action.id}
            value={titleDraft ?? title}
            onFocus={() => {
              if (renameNewAction === action.id) setRenameNewAction(null);
            }}
            onChange={(event) => setTitleDraft(event.currentTarget.value.replace(/[\r\n]+/g, " "))}
            onBlur={(event) => {
              const next = cancelTitle.current ? null : actionTitleRename(event.currentTarget.value, title);
              if (next) renameAction(action.id, next);
              cancelTitle.current = false;
              setTitleDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape") {
                event.stopPropagation();
                keepMapSelection();
                cancelTitle.current = true;
              } else if (event.key !== "Enter") {
                return;
              }
              event.preventDefault();
              event.currentTarget.blur();
            }}
            className={`${titleClass} resize-none overflow-hidden border-0 bg-transparent p-0 text-text-primary outline-none placeholder:text-text-tertiary field-sizing-content`}
          />
        ) : (
          <p className={`${titleClass} ${title ? "text-text-primary" : "text-text-tertiary"}`}>{title || "Action title"}</p>
        )}
        {linking ? (
          <ActionFeatures
            features={features}
            linkedFeatureIds={linkedFeatureIds}
            hoverFeature={hoverFeature}
            onUnlink={canEdit ? toggleLinkedFeature : undefined}
            onHoverStart={setHoverFeature}
            onHoverEnd={() => setHoverFeature(null)}
          />
        ) : (
          <>
            <section aria-label="Action description" className="mt-1">
              <ParagraphField
                value={action.description}
                placeholder="Add description..."
                readOnly={!canEdit}
                onText={(change) => describeAction(action.id, change.action === "delete" ? "" : change.text)}
                className={descriptionClass}
              />
            </section>
            <ActionResourceCards />
          </>
        )}
      </div>
      {resourcesOpen ? (
        <ResourcesLibrary
          anchor={resourcesButtonRef.current}
          onClose={() => setResourcesOpen(false)}
        />
      ) : null}
    </div>
  );
}

// Features linked to this action. The X removes the link.
function ActionFeatures({
  features,
  linkedFeatureIds,
  hoverFeature,
  onUnlink,
  onHoverStart,
  onHoverEnd,
}: {
  features: ReturnType<typeof useMap>["features"];
  linkedFeatureIds: string[];
  hoverFeature: string | null;
  onUnlink?: (id: string) => void;
  onHoverStart: (id: string) => void;
  onHoverEnd: () => void;
}) {
  const rows = linkedFeatureIds.flatMap((id) => {
    const feature = features.find((item) => String(item.id) === id);
    if (!feature) return [];
    const name = typeof feature.properties.name === "string" ? feature.properties.name : id;
    return [{ id, name }];
  });

  return (
    <section aria-label="Action features" className="-mx-2 mt-1 space-y-0.5">
      {rows.map((row) => (
        <FeatureListRow
          key={row.id}
          id={row.id}
          name={row.name}
          features={features}
          pressed={false}
          hovered={hoverFeature === row.id}
          onRemove={onUnlink ? () => onUnlink(row.id) : undefined}
          removeLabel={onUnlink ? `Unlink ${row.name}` : undefined}
          onHoverStart={() => onHoverStart(row.id)}
          onHoverEnd={onHoverEnd}
        />
      ))}
    </section>
  );
}
