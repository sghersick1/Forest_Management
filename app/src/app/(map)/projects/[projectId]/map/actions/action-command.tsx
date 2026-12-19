"use client";

/*
 * The actions list in the right sidebar.
 * A row opens that action. The header switches to the open action.
 */

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { PopupContainer, PopupDivider, popupRowClassName } from "@/app/components/popup/popup";
import { ACTION_STATUSES, type ActionStatus } from "@/app/lib/actions/action-status";
import { adjacentVisibleActions } from "./action-navigation";
import { editedLabel } from "@/app/lib/actions/action-edited";
import { useMap } from "../shared/map-context";
import { ActionDetails } from "./action-details";
import { ActionStatusButton } from "./action-status";
import { ToolTip, useToolTip } from "../shared/tool-tip";

const headerButtonClass =
  "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const filterRowClass = `${popupRowClassName} flex min-w-0 items-center gap-2 overflow-hidden`;

const filterCheckboxClass =
  "size-3.5 shrink-0 appearance-none rounded-[4px] border border-text-tertiary bg-surface-canvas checked:border-border-selected checked:bg-border-selected checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%3E%3Cpath%20d=%22m3.5%208%203%203%206-6%22%20fill=%22none%22%20stroke=%22white%22%20stroke-width=%222%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22/%3E%3C/svg%3E')] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected";

// Every action. A row opens that action's details.
export function ActionList({ featureId }: { featureId?: string } = {}) {
  const { actions, selectedAction, hoverAction, setHoverAction, setSelectedAction, createAction, renameNewAction, setRenameNewAction, setStatusAction, setContextMenu, actionFeatureLinks, features, selectedFeature, canEdit } = useMap();

  const [actionFilterIds, setActionFilterIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<ActionStatus[]>([]);
  const [actionQuery, setActionQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const automaticFilterId = featureId ?? selectedFeature;
  const manualFilterIds = actionFilterIds.filter((id) => features.some((feature) => String(feature.id) === id));
  const activeFilterIds = [...new Set([...manualFilterIds, ...(automaticFilterId === null ? [] : [automaticFilterId])])].filter((id) => features.some((feature) => String(feature.id) === id));
  const linkedActionIds = new Set(actionFeatureLinks.filter((link) => activeFilterIds.includes(link.featureId)).map((link) => link.actionId));
  const visibleActions = actions.filter((action) => (activeFilterIds.length === 0 || linkedActionIds.has(action.id)) && (statusFilter.length === 0 || statusFilter.includes(action.status)) && action.name.toLowerCase().includes(actionQuery.trim().toLowerCase()));
  const activeFilterCount = activeFilterIds.length + statusFilter.length;
  const { previous: previousAction, next: nextAction } = adjacentVisibleActions(visibleActions, selectedAction);
  const tip = useToolTip();
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  async function addAction() {
    setCreating(true);
    setCreateError(null);
    try {
      await createAction(featureId);
    } catch {
      setCreateError("Could not create action. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    return () => setHoverAction(null);
  }, [setHoverAction]);

  useEffect(() => {
    if (!filterOpen) return;
    function dismiss(event: PointerEvent) {
      if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [filterOpen]);

  return (
    <>
      <div className={`flex shrink-0 items-center ${featureId === undefined ? "border-b border-border-map bg-surface-canvas px-4 py-2" : "px-2 py-1"}`}>
        {featureId === undefined ? <p className="template-body-medium-emphasized whitespace-nowrap text-text-primary">
          Actions
        </p> : <div className="flex min-w-0 flex-1 items-center gap-1 rounded-[4px] bg-surface-canvas px-1 focus-within:outline-1 focus-within:outline-border-selected">
          <img src="/icons/map/search-outline.svg" alt="" width={20} height={20} />
          <input aria-label="Search feature actions" placeholder="Search actions…" value={actionQuery} onChange={(event) => setActionQuery(event.target.value)} className="template-body-small min-w-0 flex-1 border-0 bg-transparent py-1 text-text-primary outline-none placeholder:text-text-tertiary" />
        </div>}
        {selectedAction !== null ? (
          <div role="group" aria-label="Action navigation" className="ml-auto flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous action"
              {...tip.bind("previous")}
              disabled={!previousAction}
              onClick={() => previousAction && setSelectedAction(previousAction.id)}
              className={`${headerButtonClass} disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent`}
            >
              <Image src="/icons/map/action-previous.svg" alt="" width={20} height={20} />
              {tip.current?.id === "previous" && previousAction ? <ToolTip label="Previous" animate={tip.current.animate} /> : null}
            </button>
            <button
              type="button"
              aria-label="Next action"
              {...tip.bind("next")}
              disabled={!nextAction}
              onClick={() => nextAction && setSelectedAction(nextAction.id)}
              className={`${headerButtonClass} disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent`}
            >
              <Image src="/icons/map/action-next.svg" alt="" width={20} height={20} />
              {tip.current?.id === "next" && nextAction ? <ToolTip label="Next" animate={tip.current.animate} /> : null}
            </button>
          </div>
        ) : (
          <div className="ml-auto flex items-center gap-1">
        <div ref={filterRef} className="relative" onKeyDown={(event) => { if (event.key === "Escape") { setFilterOpen(false); filterRef.current?.querySelector("button")?.focus(); } }}>
          <button type="button" aria-label={activeFilterCount ? `Filter actions (${activeFilterCount} active)` : "Filter actions"} aria-expanded={filterOpen} aria-haspopup="dialog" onClick={() => setFilterOpen(!filterOpen)} onPointerEnter={() => tip.show("filter", true)} onPointerLeave={() => tip.hide("filter")} onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) tip.show("filter", false); }} onBlur={() => tip.hide("filter")} onPointerDown={() => tip.dismiss("filter")} className={`relative ${headerButtonClass}`}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            {tip.current?.id === "filter" ? <ToolTip label="Filter actions" animate={tip.current.animate} /> : null}
            {activeFilterCount > 0 ? <span aria-hidden="true" className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-red-500" /> : null}
          </button>
          {filterOpen ? <PopupContainer role="dialog" aria-label="Filter actions by feature" className="absolute right-0 top-full z-30 mt-1 w-56 max-w-[80vw] overflow-hidden">
            <div className="flex items-center justify-between px-2 py-1"><p className="template-body-small text-text-primary">Filter</p><button type="button" onClick={() => { setActionFilterIds([]); setStatusFilter([]); }} className="template-body-small cursor-pointer text-text-tertiary hover:text-text-primary">Clear</button></div>
            <PopupDivider />
            <p className="template-label-xs px-2 py-1 text-text-tertiary">Status</p>
            {ACTION_STATUSES.map((status) => <label key={status.id} className={filterRowClass}><input type="checkbox" checked={statusFilter.includes(status.id)} onChange={(event) => setStatusFilter(event.target.checked ? [...statusFilter, status.id] : statusFilter.filter((value) => value !== status.id))} className={filterCheckboxClass} /><span className="min-w-0 flex-1 truncate">{status.label}</span></label>)}
            <PopupDivider />
            <p className="template-label-xs px-2 py-1 text-text-tertiary">Features</p>
            {/* Projects can hold many features, so only this list scrolls. */}
            <div className="max-h-64 overflow-y-auto overflow-x-hidden">{features.map((feature) => {
              const id = String(feature.id);
              const name = typeof feature.properties.name === "string" ? feature.properties.name : id;
              return <label key={id} className={filterRowClass}><input type="checkbox" checked={manualFilterIds.includes(id)} onChange={(event) => setActionFilterIds(event.target.checked ? [...manualFilterIds, id] : manualFilterIds.filter((value) => value !== id))} className={filterCheckboxClass} /><span className="min-w-0 flex-1 truncate">{name}</span>{automaticFilterId === id ? <span className="template-label-xs shrink-0 rounded-[4px] bg-surface-selected px-1.5 py-0.5 text-border-selected">Selected</span> : null}</label>;
            })}</div>
          </PopupContainer> : null}
        </div>
        {canEdit ? <button
          type="button"
          aria-label="Add action"
          disabled={creating}
          onPointerEnter={() => tip.show("add", true)}
          onPointerLeave={() => tip.hide("add")}
          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) tip.show("add", false); }}
          onBlur={() => tip.hide("add")}
          onPointerDown={() => tip.dismiss("add")}
          onClick={() => void addAction()}
          className={headerButtonClass}
        >
          <img src="/icons/map/add-outline.svg" alt="" width={18} height={18} className="shrink-0" />
          {tip.current?.id === "add" ? <ToolTip label="Add action" animate={tip.current.animate} /> : null}
        </button> : null}
          </div>
        )}
      </div>
      {createError ? <p role="alert" className="template-body-small px-4 py-2 text-text-primary">{createError}</p> : null}
      {selectedAction !== null ? <div className="min-h-0 flex-1"><ActionDetails key={selectedAction} renameNewAction={renameNewAction} setRenameNewAction={setRenameNewAction} /></div> : <div className={`flex min-h-0 flex-1 flex-col bg-transparent px-2 py-2 ${visibleActions.length === 0 ? "items-center justify-center pb-16" : "gap-1.5 overflow-y-auto"}`}>
        {visibleActions.length === 0 ? (
          <>
            <Image src="/images/no-actions.png" alt="" width={1024} height={752} className="h-auto w-40 max-w-full" />
            <p className="template-body-medium text-center text-text-tertiary">No actions added yet</p>
            {canEdit ? (
              <button
                type="button"
                disabled={creating}
                onClick={() => void addAction()}
                className="template-body-small flex h-7 cursor-pointer items-center gap-1.5 rounded-[100px] bg-map-action-linked px-3 text-white mt-3 transition-[background-color,transform] duration-200 ease-in-out hover:bg-[color-mix(in_srgb,var(--map-action-linked)_85%,black)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:cursor-default disabled:opacity-50"
              >
                Add action
              </button>
            ) : null}
          </>
        ) : null}
        {visibleActions.map((action) => {
          const hovered = hoverAction === action.id;
          return (
            <ActionRow
              key={action.id}
              id={action.id}
              name={action.name}
              description={action.description}
              status={action.status}
              editedAt={action.editedAt}
              hovered={hovered}
              onHover={setHoverAction}
              onOpen={() => setSelectedAction(action.id)}
              onStatus={(status) => setStatusAction(action.id, status)}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!canEdit) return;
                setContextMenu({ kind: "action", id: action.id, x: event.clientX, y: event.clientY });
              }}
            />
          );
        })}
      </div>}
    </>
  );
}

function ActionRow({
  id,
  name,
  description,
  status,
  editedAt,
  hovered,
  onHover,
  onOpen,
  onStatus,
  onContextMenu,
}: {
  id: number;
  name: string;
  description: string;
  status: ActionStatus;
  editedAt: string;
  hovered: boolean;
  onHover: (id: number | null) => void;
  onOpen: () => void;
  onStatus: (status: ActionStatus) => void;
  onContextMenu: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  function syncHoverFromPointer() {
    onHover(null);
    // After the status menu unmounts, keep hover only if the pointer is still on this row.
    requestAnimationFrame(() => {
      if (rowRef.current?.matches(":hover")) onHover(id);
    });
  }

  return (
    <div
      ref={rowRef}
      role="button"
      tabIndex={0}
      data-testid="action-list-item"
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      onContextMenu={onContextMenu}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onOpen();
      }}
      className={`group relative flex w-full cursor-pointer items-start gap-0 rounded-[6px] px-2 py-1.5 text-left transition-colors duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary hover:bg-surface-translucent-placeholder-2 ${hovered ? "bg-surface-translucent-placeholder-2" : ""}`}
    >
      {/* Soft edge under the trailing meta — bleeds left over title/description like Cursor. */}
      <div aria-hidden="true" className="action-row-fade" data-hovered={hovered ? "" : undefined} />
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className="template-body-medium-emphasized overflow-hidden whitespace-nowrap text-text-primary">{name}</p>
        <p className="template-body-small overflow-hidden whitespace-nowrap text-text-tertiary">{description.trim() ? description : "No description"}</p>
      </div>
      {/* w-7 matches size-7 header buttons. -ml-1 overlaps the text by 4px under the status button. */}
      <div className="relative z-[2] -ml-1 flex w-7 shrink-0 flex-col items-center gap-0.5">
        <ActionStatusButton
          status={status}
          onStatus={(next) => {
            onStatus(next);
            syncHoverFromPointer();
          }}
        />
        <p suppressHydrationWarning className="template-body-small text-text-tertiary">
          <span className="sr-only">edited </span>
          {editedLabel(new Date(editedAt), new Date())}
        </p>
      </div>
    </div>
  );
}
