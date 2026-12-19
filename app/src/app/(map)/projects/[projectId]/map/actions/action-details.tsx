"use client";

/*
 * Details for the selected action.
 * The right sidebar shows this in place of the action list.
 */

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ParagraphField } from "@/app/components/texts/paragraph-field";
import { keepMapSelection } from "@/app/components/texts/text-field-change";
import { actionTitleForEditor, actionTitleRename } from "@/app/lib/actions/action-title";
import { useLatest } from "@/app/hooks/use-latest";
import { useMap } from "../shared/map-context";
import { useActionEdits } from "./action-edits";
import { ActionResourceCards } from "../resources/action-resource-cards";
import { ActionStatusButton } from "./action-status";
import { ResourcesLibrary } from "../resources/resources-library";
import { clickLeavesLinkMode } from "./link-mode-click";
import { ActionFeatures } from "./action-features";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import { ActionTemplatesDialog } from "./action-templates-dialog";
import { unsyncProjectAction } from "@/app/lib/actions/update-action-template";

const toolButtonClass =
  "flex size-6 shrink-0 items-center justify-center rounded-full text-text-tertiary focus-visible:outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-selected";

const titleClass =
  "template-body-large block w-full whitespace-pre-wrap [overflow-wrap:anywhere]";

const descriptionClass =
  "template-body-medium-paragraph block w-full resize-none overflow-hidden border-0 bg-transparent text-left whitespace-pre-wrap [overflow-wrap:anywhere] text-text-secondary outline-none placeholder:text-text-tertiary field-sizing-content";

// Controls stay above the scrollable action text.
export function ActionDetails({
  renameNewAction,
  setRenameNewAction,
}: {
  renameNewAction: number | null;
  setRenameNewAction: (id: number | null) => void;
}) {
  const {
    projectId,
    actions,
    selectedAction,
    setSelectedAction,
    setStatusAction,
    linking,
    setLinking,
    canEdit,
    commitSyncedAction,
    reportSaveError,
  } = useMap();
  const { renameAction, describeAction } = useActionEdits();
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [templatesKey, setTemplatesKey] = useState(0);
  const [unsyncing, setUnsyncing] = useState(false);
  const tip = useToolTip();
  // Popups anchor to these buttons, so they live in state and render once the button exists.
  const [resourcesButton, setResourcesButton] = useState<HTMLButtonElement | null>(null);
  const [featuresButton, setFeaturesButton] = useState<HTMLButtonElement | null>(null);
  const cancelTitle = useRef(false);
  const setLinkingRef = useLatest(setLinking);

  // A left press outside a feature and the Select Features dialog leaves link mode.
  // pointerdown matches the resources popup, so a sidebar resize closes before the drag.
  useEffect(() => {
    if (!linking) return;
    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      const target = event.target;
      const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
      if (element && featuresButton?.contains(element)) return;
      if (!clickLeavesLinkMode(element)) return;
      setLinkingRef.current(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [linking, featuresButton]);

  if (selectedAction === null) return null;

  const action = actions.find((item) => item.id === selectedAction);
  if (!action) return null;
  const openAction = action;

  // Older and newly created actions use this nonblank default in storage.
  const title = actionTitleForEditor(openAction.name);
  const synced = openAction.templateId !== null;
  const textEditable = canEdit && !synced;

  async function unsync() {
    if (!synced || unsyncing) return;
    setUnsyncing(true);
    try {
      await unsyncProjectAction(projectId, openAction.id);
      commitSyncedAction(openAction.id, {
        name: openAction.name,
        description: openAction.description,
        templateId: null,
        editedAt: openAction.editedAt,
      });
    } catch (error) {
      console.error(error);
      reportSaveError();
    } finally {
      setUnsyncing(false);
    }
  }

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
              ref={setFeaturesButton}
              type="button"
              aria-label="Select features"
              aria-expanded={linking}
              {...tip.bind("features")}
              onClick={() => setLinking(!linking)}
              className={`${toolButtonClass} action-detail-pill cursor-pointer bg-surface-canvas`}
            >
              <Image src="/icons/map/action-link-features.svg" alt="" width={14} height={14} />
              {tip.current?.id === "features" ? <ToolTip label="Select features" animate={tip.current.animate} /> : null}
            </button>
            {synced ? null : (
            <button
              ref={setResourcesButton}
              type="button"
              aria-label="Resources"
              aria-expanded={resourcesOpen}
              {...tip.bind("resources")}
              onClick={() => {
                setResourcesOpen((open) => !open);
                setLinking(false);
              }}
              className={`${toolButtonClass} action-detail-pill cursor-pointer bg-surface-canvas`}
            >
              <Image src="/icons/map/action-resources.svg" alt="" width={14} height={14} />
              {tip.current?.id === "resources" ? <ToolTip label="Resources" animate={tip.current.animate} /> : null}
            </button>
            )}
            <button
              type="button"
              aria-label="Templates"
              aria-expanded={templatesKey > 0}
              {...tip.bind("templates")}
              onClick={() => {
                const dialog = document.querySelector<HTMLDialogElement>("[data-testid=templates-dialog]");
                if (dialog?.open) return;
                setTemplatesKey((key) => key + 1);
                setResourcesOpen(false);
                setLinking(false);
              }}
              className={`${toolButtonClass} action-detail-pill cursor-pointer bg-surface-canvas`}
            >
              <Image src="/icons/map/action-templates.svg" alt="" width={16} height={16} />
              {tip.current?.id === "templates" ? <ToolTip label="Templates" animate={tip.current.animate} /> : null}
            </button>
          </>
        ) : null}
        {synced && canEdit ? (
          <button
            type="button"
            aria-label="Unsync template"
            disabled={unsyncing}
            {...tip.bind("unsync")}
            onClick={() => void unsync()}
            className="ml-auto flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-primary hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected disabled:cursor-wait"
          >
            <span aria-hidden="true" className="size-[18px] bg-text-primary mask-[url(/icons/map/unsync-icon.svg)] mask-center mask-no-repeat mask-size-contain" />
            {tip.current?.id === "unsync" ? <ToolTip label="Unsync template" animate={tip.current.animate} /> : null}
          </button>
        ) : null}
        <button type="button" aria-label="Close action" {...tip.bind("close")} onClick={() => setSelectedAction(null)} className={`${synced && canEdit ? "" : "ml-auto"} flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-primary hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected`}>
          <span aria-hidden="true" className="size-[18px] bg-current mask-[url(/icons/map/close-outline.svg)] mask-center mask-no-repeat mask-contain" />
          {tip.current?.id === "close" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4">
        {textEditable ? (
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
                event.preventDefault();
                event.currentTarget.blur();
                return;
              }
              if (event.key !== "Enter") return;
              event.preventDefault();
              event.currentTarget.blur();
              const description = event.currentTarget.parentElement?.querySelector<HTMLTextAreaElement>('textarea[aria-label="Description"]');
              if (!description) return;
              description.focus();
              description.setSelectionRange(0, 0);
            }}
            className={`${titleClass} resize-none overflow-hidden border-0 bg-transparent p-0 text-text-primary outline-none placeholder:text-text-tertiary field-sizing-content`}
          />
        ) : (
          <p className={`${titleClass} ${title ? "text-text-primary" : "text-text-tertiary"}`}>{title || "Action title"}</p>
        )}
        <section aria-label="Action description" className="mt-1">
          <ParagraphField
            value={action.description}
            placeholder="Add description..."
            readOnly={!textEditable}
            preserveWhitespace
            onText={(change) => describeAction(action.id, change.action === "delete" ? "" : change.text)}
            className={descriptionClass}
          />
        </section>
        <ActionResourceCards />
      </div>
      {resourcesOpen ? (
        <ResourcesLibrary
          anchor={resourcesButton}
          onClose={() => setResourcesOpen(false)}
        />
      ) : null}
      {linking ? (
        <ActionFeatures
          anchor={featuresButton}
          onClose={() => setLinking(false)}
        />
      ) : null}
      {templatesKey > 0 ? (
        <ActionTemplatesDialog key={templatesKey} action={action} onClose={() => setTemplatesKey(0)} />
      ) : null}
    </div>
  );
}
