"use client";

/*
 * Details for the selected action.
 * The right sidebar shows this in place of the action list.
 */

import { ActionDescriptionField } from "../../actions/action-description";
import { AssociatedStands } from "../../actions/associated-stands";
import { SentenceField } from "@/app/components/texts/sentence-field";
import { useState } from "react";
import type { TextFieldChange } from "@/app/components/texts/text-field-change";
import { useMap } from "../state/map-context";
import { FeatureListRow } from "./feature-list-row";

const headerButtonClass =
  "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

// Name, then either the description or the feature list.
export function ActionDetails() {
  const {
    canEditStands,
    actions,
    features,
    selectedAction,
    renameAction,
    describeAction,
    linking,
    setLinking,
    linkedFeatureIds,
    setActionStandLinked,
    actionLinkError,
    hoverFeature,
    setHoverFeature,
  } = useMap();

  if (selectedAction === null) return null;

  const action = actions.find((item) => item.id === selectedAction);
  if (!action) return null;

  const stands = features.flatMap((feature) => feature.geometry.type === "Polygon" ? [{
    id: String(feature.id),
    name: typeof feature.properties.name === "string" ? feature.properties.name : String(feature.id),
  }] : []);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <ActionHeader
        actionId={action.id}
        name={action.name}
        featuresOpen={linking}
        onToggleFeatures={canEditStands ? () => setLinking(!linking) : undefined}
        onName={canEditStands ? (change) => saveName(action.id, action.name, change, renameAction) : undefined}
      />
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 py-2">
        {linking ? (
          <ActionFeatures
            features={features}
            linkedFeatureIds={linkedFeatureIds}
            hoverFeature={hoverFeature}
            onUnlink={(standId) => setActionStandLinked(action.id, standId, false)}
            onHoverStart={setHoverFeature}
            onHoverEnd={() => setHoverFeature(null)}
          />
        ) : (
          <ActionDescriptionField
            name={action.name}
            value={action.description}
            onSave={canEditStands ? (description) => describeAction(action.id, description) : undefined}
          />
        )}
        <AssociatedStands
          stands={stands}
          selectedIds={linkedFeatureIds.filter((id) => stands.some((stand) => stand.id === id))}
          onChange={canEditStands ? (standId, linked) => setActionStandLinked(action.id, standId, linked) : undefined}
        />
        {actionLinkError ? <p role="alert" className="template-label-small text-red-700">Could not update associated stands.</p> : null}
      </div>
    </div>
  );
}

// The action title and its header buttons.
function ActionHeader({
  actionId,
  name,
  featuresOpen,
  onToggleFeatures,
  onName,
}: {
  actionId: number;
  name: string;
  featuresOpen: boolean;
  onToggleFeatures?: () => void;
  onName?: (change: TextFieldChange) => Promise<void>;
}) {
  const { renameNewAction, setRenameNewAction } = useMap();
  const [nameFailed, setNameFailed] = useState(false);
  return (
    <header className="flex w-full shrink-0 items-center gap-2  px-2 pt-2">
      <div className="min-w-0 flex-1">
        {onName ? (
          <SentenceField
            key={actionId}
            value={name}
            ariaLabel="Action name"
            onText={async (change) => {
              setNameFailed(false);
              try {
                await onName(change);
              } catch {
                setNameFailed(true);
              }
            }}
            autoEdit={renameNewAction === actionId}
            onEditFocus={() => { if (renameNewAction === actionId) setRenameNewAction(null); }}
          />
        ) : <p className="template-body-medium-emphasized px-2">{name}</p>}
        {nameFailed ? <p role="alert" className="template-label-small px-2 text-red-700">Could not save action name.</p> : null}
      </div>
      {onToggleFeatures ? (
        <div className="flex shrink-0 items-center gap-2 px-2">
          <button
            type="button"
            aria-label="Link stands on map"
            title="Link stands on map"
            aria-pressed={featuresOpen}
            onClick={onToggleFeatures}
            className={`${headerButtonClass} aria-pressed:bg-surface-action-linked aria-pressed:hover:bg-surface-action-linked`}
          >
            <span aria-hidden="true" className="size-[18px] bg-current text-text-primary [mask-image:url(/icons/map/add-keyframes.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]" />
          </button>
        </div>
      ) : null}
    </header>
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
  onUnlink: (id: string) => Promise<void>;
  onHoverStart: (id: string) => void;
  onHoverEnd: () => void;
}) {
  const [unlinkFailed, setUnlinkFailed] = useState(false);
  const rows = linkedFeatureIds.flatMap((id) => {
    const feature = features.find((item) => String(item.id) === id);
    if (!feature) return [];
    const name = typeof feature.properties.name === "string" ? feature.properties.name : id;
    return [{ id, name }];
  });

  return (
    <section aria-label="Action features" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto bg-surface-canvas">
      {rows.map((row) => (
        <FeatureListRow
          key={row.id}
          id={row.id}
          name={row.name}
          features={features}
          pressed={false}
          hovered={hoverFeature === row.id}
          onRemove={async () => {
            setUnlinkFailed(false);
            try {
              await onUnlink(row.id);
            } catch {
              setUnlinkFailed(true);
            }
          }}
          removeLabel={`Unlink ${row.name}`}
          onHoverStart={() => onHoverStart(row.id)}
          onHoverEnd={onHoverEnd}
        />
      ))}
      {unlinkFailed ? <p role="alert" className="template-label-small text-red-700">Could not unlink the stand.</p> : null}
    </section>
  );
}

// A blank name stays as it is. Delete does not clear an action name.
async function saveName(
  id: number,
  name: string,
  change: TextFieldChange,
  renameAction: (id: number, name: string) => Promise<void>,
) {
  if (change.action === "delete" || change.text === name) return;
  await renameAction(id, change.text);
}
