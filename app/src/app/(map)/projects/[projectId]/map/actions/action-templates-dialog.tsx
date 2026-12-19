"use client";

/*
 * Centered library of the signed-in user's action templates.
 * Choosing a row replaces the open action. Create saves that action as a template.
 */

import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { PopupContainer } from "@/app/components/popup/popup";
import { PopupMenuItem } from "@/app/components/popup/popup-menu";
import { useAnchoredMenu } from "../shared/anchored-menu";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import {
  applyProjectActionTemplate,
  createProjectActionTemplate,
  deleteProjectActionTemplate,
  listProjectActionTemplates,
} from "@/app/lib/actions/update-action-template";
import {
  actionCanBecomeTemplate,
  filterTemplatesBySearch,
  formatTemplateDate,
  mergeLoadedTemplates,
} from "@/app/lib/actions/action-template";
import type { ActionTemplateRecord } from "@/app/lib/actions/action-templates";
import type { ProjectAction } from "@/app/lib/actions/actions";
import { actionTitleForEditor } from "@/app/lib/actions/action-title";
import { linkedResourceIds } from "@/app/lib/resources/action-resource-links";
import { useMap } from "../shared/map-context";

export function ActionTemplatesDialog({
  action,
  onClose,
}: {
  action: ProjectAction;
  onClose: () => void;
}) {
  const tip = useToolTip();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const {
    projectId,
    actionResourceLinks,
    waitForSidebarWrites,
    commitSyncedAction,
    clearTemplate,
  } = useMap();
  const droppedTemplateIds = useRef(new Set<number>());
  const [templates, setTemplates] = useState<ActionTemplateRecord[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const current = dialogRef.current;
    if (!current) return;
    const dialog: HTMLDialogElement = current;
    if (!dialog.open) dialog.show();
    searchRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (document.querySelector(":popover-open")) return;
      dialog.close();
    }
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && dialog.contains(event.target)) return;
      dialog.close();
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listProjectActionTemplates()
      .then((rows) => {
        if (cancelled) return;
        const dropped = droppedTemplateIds.current;
        setTemplates((current) =>
          mergeLoadedTemplates(
            rows.filter((row) => !dropped.has(row.id)),
            current?.filter((row) => !dropped.has(row.id)) ?? null,
          ),
        );
      })
      .catch(() => {
        if (!cancelled) setError("Could not load templates.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resourceLinkCount = linkedResourceIds(actionResourceLinks, action.id).length;
  const canCreate = actionCanBecomeTemplate(action, resourceLinkCount);
  const visible = templates ? filterTemplatesBySearch(templates, query) : [];
  const previewTitle = actionTitleForEditor(action.name) || action.name;

  async function createTemplate() {
    if (busy || !canCreate) return;
    setBusy(true);
    setError(null);
    try {
      await waitForSidebarWrites();
      const created = await createProjectActionTemplate(projectId, action.id);
      commitSyncedAction(action.id, {
        name: created.name,
        description: created.description,
        templateId: created.id,
        editedAt: created.editedAt,
        resourceIds: created.resourceIds,
      });
      setTemplates((current) => [created, ...(current ?? []).filter((item) => item.id !== created.id)]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create template.");
    } finally {
      setBusy(false);
    }
  }

  async function applyTemplate(template: ActionTemplateRecord) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await waitForSidebarWrites();
      const applied = await applyProjectActionTemplate(projectId, action.id, template.id);
      commitSyncedAction(action.id, {
        name: applied.name,
        description: applied.description,
        templateId: applied.templateId,
        editedAt: applied.editedAt,
        resourceIds: applied.resourceIds,
      });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not apply template.");
      setBusy(false);
    }
  }

  async function deleteTemplate(template: ActionTemplateRecord) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteProjectActionTemplate(template.id);
      clearTemplate(template.id);
      droppedTemplateIds.current.add(template.id);
      setTemplates((current) => (current ?? []).filter((item) => item.id !== template.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete template.");
    } finally {
      setBusy(false);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      data-testid="templates-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      className="fixed inset-auto top-1/2 left-1/2 z-50 m-0 max-h-none w-[min(100%-2rem,478px)] max-w-none -translate-x-1/2 -translate-y-1/2 border-0 bg-transparent p-0 text-text-primary shadow-none"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col gap-1.5">
        <div className="template-popup-card flex h-[458px] min-h-[220px] shrink flex-col overflow-hidden">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border-map py-2 pr-2 pl-4">
            <h2 id={titleId} className="template-body-large text-text-primary">Templates</h2>
            <button
              type="button"
              aria-label="Close templates"
              {...tip.bind("close")}
              onClick={() => dialogRef.current?.close()}
              className="relative ml-auto flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
            >
              <span
                aria-hidden="true"
                className="size-[18px] bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                style={{ maskImage: "url(/icons/map/close-outline.svg)" }}
              />
              {tip.current?.id === "close" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
            </button>
          </div>
          <div className="flex h-11 shrink-0 items-center border-b border-border-map px-2">
            <div className="flex w-full items-center gap-2 px-2">
              <Image src="/icons/map/template-search.svg" alt="" width={14} height={14} />
              <input
                ref={searchRef}
                aria-label="Search templates"
                placeholder="Search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                className="template-body-small min-w-0 flex-1 border-0 bg-transparent text-text-primary outline-none placeholder:text-text-tertiary"
              />
            </div>
          </div>
          <div
            className={`flex min-h-0 flex-1 flex-col px-2 pt-2 ${
              templates !== null && visible.length === 0 && !query.trim()
                ? "items-center justify-center pb-12"
                : "gap-1.5 overflow-y-auto"
            }`}
          >
            {templates === null && !error ? (
              <p className="template-body-small px-3 py-4 text-text-tertiary">Loading templates…</p>
            ) : null}
            {visible.map((template) => (
              <TemplateRow
                key={template.id}
                template={template}
                disabled={busy}
                onApply={() => void applyTemplate(template)}
                onDelete={() => void deleteTemplate(template)}
              />
            ))}
            {templates !== null && visible.length === 0 ? (
              query.trim() ? (
                <p className="template-body-small px-2 py-4 text-text-tertiary">No matching templates</p>
              ) : (
                <>
                  <Image
                    src="/images/no-action-templates-empty.png"
                    alt=""
                    width={1024}
                    height={752}
                    className="h-auto w-40 max-w-full"
                  />
                  <p className="template-body-medium text-center text-text-tertiary">
                    No action templates created yet
                  </p>
                </>
              )
            ) : null}
          </div>
          {error ? <p role="alert" className="template-body-small px-4 py-3 text-red-700">{error}</p> : null}
        </div>
        {canCreate ? (
          <div className="template-popup-card shrink-0 overflow-hidden">
            <div className="flex h-8 items-center gap-1.5 border-b border-border-map px-4 py-1">
              <Image src="/icons/map/template-create.svg" alt="" width={12} height={12} />
              <span className="template-body-small flex-1 text-text-primary">Create template</span>
            </div>
            <div data-testid="template-preview" className="flex items-center gap-3 px-4 py-4">
              <div className="min-w-0 flex-1">
                <TemplateMeta
                  name={previewTitle}
                  useCount={0}
                  resourceCount={resourceLinkCount}
                  editedAt={action.editedAt}
                  clampName
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void createTemplate()}
                className="template-body-small inline-flex h-6 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-border-map bg-surface-canvas px-3 text-text-tertiary shadow-[0_1px_4px_rgb(12_12_13/5%)] hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected disabled:cursor-wait"
              >
                <span aria-hidden="true" className="size-2 shrink-0 bg-current mask-[url(/icons/map/add-outline.svg)] mask-center mask-no-repeat mask-size-contain" />
                New Template
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </dialog>,
    document.body,
  );
}

function TemplateRow({
  template,
  disabled,
  onApply,
  onDelete,
}: {
  template: ActionTemplateRecord;
  disabled: boolean;
  onApply: () => void;
  onDelete: () => void;
}) {
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div data-testid="template-row" className="group relative shrink-0 rounded-md hover:bg-surface-translucent-placeholder-2 focus-within:bg-surface-translucent-placeholder-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onApply}
        className="block w-full cursor-pointer rounded-md p-2 pr-10 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected disabled:cursor-wait"
      >
        <TemplateMeta
          name={template.name}
          useCount={template.useCount}
          resourceCount={template.resourceCount}
          editedAt={template.editedAt}
        />
      </button>
      <button
        ref={menuButtonRef}
        type="button"
        aria-label={`Template options for ${template.name}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        disabled={disabled}
        onClick={() => setMenuOpen((open) => !open)}
        className={`absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:cursor-wait ${menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"}`}
      >
        <span aria-hidden="true" className="size-6 bg-current text-text-tertiary mask-[url(/icons/map/more-horizontal.svg)] mask-center mask-no-repeat mask-size-contain" />
      </button>
      {menuOpen ? (
        <TemplateOptionsMenu
          id={menuId}
          name={template.name}
          triggerRef={menuButtonRef}
          disabled={disabled}
          onClose={() => {
            setMenuOpen(false);
            menuButtonRef.current?.focus();
          }}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  );
}

function TemplateOptionsMenu({
  id,
  name,
  triggerRef,
  disabled,
  onClose,
  onDelete,
}: {
  id: string;
  name: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  onClose: () => void;
  onDelete: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    menu.showPopover();
    return () => {
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, []);

  useAnchoredMenu(triggerRef, menuRef, "right");

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const close = () => onCloseRef.current();
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [triggerRef]);

  return (
    <PopupContainer
      ref={menuRef}
      id={id}
      popover="manual"
      role="menu"
      aria-label={`Template options for ${name}`}
      className="fixed inset-auto z-50 m-0 w-48"
    >
      {/* Edit is a placeholder until a template editor exists. */}
      <PopupMenuItem onClick={() => onClose()}>Edit</PopupMenuItem>
      <PopupMenuItem
        disabled={disabled}
        onClick={() => {
          onClose();
          onDelete();
        }}
      >
        Delete
      </PopupMenuItem>
    </PopupContainer>
  );
}

function TemplateMeta({
  name,
  useCount,
  resourceCount,
  editedAt,
  clampName = false,
}: {
  name: string;
  useCount: number;
  resourceCount: number;
  editedAt: string;
  clampName?: boolean;
}) {
  const tip = useToolTip();
  return (
    <>
      <p className={`template-body-medium-emphasized break-words text-text-primary ${clampName ? "line-clamp-2" : ""}`}>{name}</p>
      <p className="template-label-compact mt-0.5 flex min-h-4 flex-wrap items-center gap-x-2 gap-y-1 text-text-tertiary">
        <span className="inline-flex items-center gap-0.5" {...tip.bind("uses")}>
          <Image src="/icons/map/template-uses.svg" alt="" width={12} height={12} />
          <span data-testid="template-use-count">{useCount}</span>
          {tip.current?.id === "uses" ? <ToolTip label="Active uses" animate={tip.current.animate} /> : null}
        </span>
        <span className="inline-flex items-center gap-0.5" {...tip.bind("resources")}>
          <Image src="/icons/map/action-resources.svg" alt="" width={12} height={12} />
          <span data-testid="template-resource-count">{resourceCount}</span>
          {tip.current?.id === "resources" ? <ToolTip label="Resources attached" animate={tip.current.animate} /> : null}
        </span>
        <span aria-hidden="true" className="h-2 border-l border-border-map" />
        <span {...tip.bind("edited")}>
          {formatTemplateDate(editedAt)}
          {tip.current?.id === "edited" ? <ToolTip label="Date edited" animate={tip.current.animate} /> : null}
        </span>
      </p>
    </>
  );
}
