"use client";

import { isResourceUrl } from "@/app/lib/resources/resource-url";

/*
 * Personal Resources library popup for the open action.
 * Plus opens a second create panel with the same chrome.
 */

import Image from "next/image";
import { useLayoutEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import { PopupContainer, PopupDivider } from "@/app/components/popup/popup";
import {
  filterLibraryBySearch,
  libraryItemsWithAttached,
} from "@/app/lib/resources/action-resource-links";
import { useMap } from "../shared/map-context";
import { POPUP_OVERLAP, placeBesideSidebar, trackBesideSidebar } from "../shared/sidebar-popup-position";

const PANEL_WIDTH = 280;

const iconButtonClassName =
  "relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const panelClassName = "fixed z-50 flex w-[280px] flex-col overflow-hidden";

const panelHeaderClassName = "flex h-8 shrink-0 items-center justify-between px-1";

const fieldBoxClassName = "template-body-small border-[0.5px] py-1";

const fieldClassName = `${fieldBoxClassName} w-full min-w-0 rounded-[4px] border-border-map bg-surface-translucent-placeholder-2 px-2 text-text-primary outline-none placeholder:text-text-tertiary focus:border-border-selected`;

const fieldRowClassName = "grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2";

const fieldLabelClassName = "template-body-small text-text-tertiary";

export function ResourcesLibrary({
  anchor,
  onClose,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const {
    resources,
    actionResourceLinks,
    selectedAction,
    currentUserId,
    attachResource,
    unlinkResource,
    createAndAttachResource,
  } = useMap();
  const tip = useToolTip();
  const libraryTitleId = useId();
  const createTitleId = useId();
  const libraryRef = useRef<HTMLDivElement>(null);
  const createRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const library = useMemo(
    () =>
      resources
        .filter((resource) => currentUserId !== null && resource.ownerId === currentUserId)
        .map((resource) => ({ id: resource.id, title: resource.title })),
    [resources, currentUserId],
  );
  const filtered = filterLibraryBySearch(library, query);
  const items = libraryItemsWithAttached(filtered, actionResourceLinks, selectedAction);

  useLayoutEffect(() => {
    const library = libraryRef.current;
    if (!anchor || !library) return;
    return trackBesideSidebar(anchor, library, () => {
      const pos = placeBesideSidebar(anchor, library, creating ? PANEL_WIDTH : 0);
      library.style.top = `${pos.top}px`;
      library.style.left = `${pos.left}px`;
      const create = createRef.current;
      if (!create) return;
      create.style.top = `${pos.top}px`;
      create.style.left = `${pos.left - create.offsetWidth + POPUP_OVERLAP}px`;
    });
  }, [anchor, creating]);

  useLayoutEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (creating) {
        setCreating(false);
        setError(null);
        return;
      }
      onClose();
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (libraryRef.current?.contains(target)) return;
      if (createRef.current?.contains(target)) return;
      if (anchor?.contains(target)) return;
      onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [anchor, creating, onClose]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!isResourceUrl(url) || saving) return;
    setSaving(true);
    setError(null);
    try {
      await createAndAttachResource({ title, url });
      setCreating(false);
      setTitle("");
      setUrl("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save resource.");
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === "undefined" || !anchor) return null;

  return createPortal(
    <>
      <PopupContainer
        ref={libraryRef}
        role="dialog"
        aria-labelledby={libraryTitleId}
        data-testid="resources-library"
        className={panelClassName}
      >
        <div className={panelHeaderClassName}>
          <p
            id={libraryTitleId}
            className="template-body-small min-w-0 flex-1 truncate px-2 text-text-primary"
          >
            Resources
          </p>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Add resource"
              aria-pressed={creating}
              {...tip.bind("add")}
              onClick={() => {
                setCreating(true);
                setError(null);
              }}
              className={iconButtonClassName}
            >
              <span
                aria-hidden="true"
                className="size-[18px] bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                style={{ maskImage: "url(/icons/map/add-outline.svg)" }}
              />
              {tip.current?.id === "add" ? <ToolTip label="Add resource" animate={tip.current.animate} /> : null}
            </button>
            <button
              type="button"
              aria-label="Close resources"
              {...tip.bind("close")}
              onClick={onClose}
              className={iconButtonClassName}
            >
              <span
                aria-hidden="true"
                className="size-[18px] bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                style={{ maskImage: "url(/icons/map/close-outline.svg)" }}
              />
              {tip.current?.id === "close" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
            </button>
          </div>
        </div>
        <PopupDivider />
        <div className="flex h-8 shrink-0 items-center gap-2 px-3">
          <Image src="/icons/map/search-outline.svg" alt="" width={14} height={14} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            aria-label="Search resources"
            className="template-body-small min-w-0 flex-1 border-0 bg-transparent text-text-primary outline-none placeholder:text-text-tertiary"
          />
        </div>
        {/* No bottom margin: the list below runs flush from this divider to the popup border. */}
        <div aria-hidden="true" className="-mx-1.5 mt-1.5 border-t border-border-map" />
        <div className="-mx-1.5 -mb-1.5 max-h-64 min-h-[120px] overflow-y-auto">
          <div className="flex flex-col gap-0.5 px-1.5 py-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid="resources-library-item"
              data-attached={item.attached ? "true" : "false"}
              onClick={() => {
                if (item.attached) unlinkResource(item.id);
                else attachResource(item.id);
              }}
              className="flex w-full cursor-pointer items-center gap-1 rounded-[4px] px-[6.2px] py-0.5 text-left transition-colors hover:bg-surface-translucent-placeholder-2"
            >
              <span className="flex size-6 shrink-0 items-center justify-center">
                <Image src="/icons/map/action-resources.svg" alt="" width={14} height={14} />
              </span>
              <span className="template-body-small min-w-0 flex-1 truncate text-text-primary">
                {item.title}
              </span>
            </button>
          ))}
          </div>
        </div>
      </PopupContainer>
      {creating ? (
        <PopupContainer
          ref={createRef}
          role="dialog"
          aria-labelledby={createTitleId}
          data-testid="resources-create"
          className={panelClassName}
        >
          <div className={panelHeaderClassName}>
            <p
              id={createTitleId}
              className="template-body-small min-w-0 flex-1 truncate px-2 text-text-primary"
            >
              Resource
            </p>
            <button
              type="button"
              aria-label="Close create resource"
              {...tip.bind("closeCreate")}
              onClick={() => {
                setCreating(false);
                setError(null);
              }}
              className={iconButtonClassName}
            >
              <span
                aria-hidden="true"
                className="size-[18px] bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                style={{ maskImage: "url(/icons/map/close-outline.svg)" }}
              />
              {tip.current?.id === "closeCreate" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
            </button>
          </div>
          <PopupDivider />
          <form onSubmit={onSave} className="flex flex-col gap-2 px-3 py-3">
            <label className={fieldRowClassName}>
              <span className={fieldLabelClassName}>Link</span>
              <input
                required
                autoFocus
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                aria-label="Resource URL"
                placeholder="https://"
                className={fieldClassName}
              />
            </label>
            <label className={fieldRowClassName}>
              <span className={fieldLabelClassName}>Name</span>
              <input
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                aria-label="Resource title"
                className={fieldClassName}
              />
            </label>
            {error ? (
              <p role="alert" className="template-body-small text-text-primary">
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                disabled={!isResourceUrl(url) || saving}
                className={`${fieldBoxClassName} shrink-0 cursor-pointer rounded-[4px] border-transparent bg-border-selected px-2 text-white hover:bg-[color-mix(in_srgb,var(--border-selected)_85%,black)] disabled:cursor-default disabled:bg-text-tertiary disabled:opacity-100`}
              >
                {saving ? "Creating…" : "Create resource"}
              </button>
            </div>
          </form>
        </PopupContainer>
      ) : null}
    </>,
    document.body,
  );
}
