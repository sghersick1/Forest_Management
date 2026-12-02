"use client";

/*
 * Personal Resources library popup for the open action.
 * Plus opens a second create panel with the same chrome.
 */

import Image from "next/image";
import { useLayoutEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { PopupContainer, PopupDivider } from "@/app/components/popup/popup";
import {
  filterLibraryBySearch,
  libraryItemsWithAttached,
} from "@/lib/resources/action-resource-links";
import { useMap } from "../state/map-context";

const PANEL_WIDTH = 280;

const iconButtonClassName =
  "relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const panelClassName = "fixed z-50 flex w-[280px] flex-col overflow-hidden";

const panelHeaderClassName = "flex h-8 shrink-0 items-center justify-between px-1";

const fieldBoxClassName = "template-body-small border-[0.5px] py-1";

const fieldClassName = `${fieldBoxClassName} w-full min-w-0 rounded-[4px] border-border-map bg-surface-translucent-placeholder-2 px-2 text-text-primary outline-none placeholder:text-text-tertiary focus:border-border-selected`;

const fieldRowClassName = "grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2";

const fieldLabelClassName = "template-body-small text-text-tertiary";

// Library opens under the button, left edges aligned, same gap and margin as
// the status menu. Create sits flush on the left of the library. When create is
// open, library shifts right if needed so both panels stay on screen.
function panelPositions(anchor: HTMLElement, creating: boolean) {
  const box = anchor.getBoundingClientRect();
  const top = Math.min(box.bottom + 6, window.innerHeight - 320);
  let libraryLeft = Math.min(
    Math.max(8, box.left),
    window.innerWidth - PANEL_WIDTH - 8,
  );
  if (creating) {
    libraryLeft = Math.max(libraryLeft, PANEL_WIDTH);
    libraryLeft = Math.min(libraryLeft, window.innerWidth - PANEL_WIDTH - 8);
  }
  return {
    library: { top, left: libraryLeft },
    create: { top, left: libraryLeft - PANEL_WIDTH },
  };
}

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
    createAndAttachResource,
  } = useMap();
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
  const [layoutTick, setLayoutTick] = useState(0);

  const library = useMemo(
    () =>
      resources
        .filter((resource) => resource.ownerId === currentUserId)
        .map((resource) => ({ id: resource.id, title: resource.title })),
    [resources, currentUserId],
  );
  const filtered = filterLibraryBySearch(library, query);
  const items = libraryItemsWithAttached(filtered, actionResourceLinks, selectedAction);

  useLayoutEffect(() => {
    function onResize() {
      setLayoutTick((tick) => tick + 1);
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, []);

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

  void layoutTick;
  const { library: libraryPos, create: createPos } = panelPositions(anchor, creating);

  return createPortal(
    <>
      <PopupContainer
        ref={libraryRef}
        role="dialog"
        aria-labelledby={libraryTitleId}
        data-testid="resources-library"
        style={{ top: libraryPos.top, left: libraryPos.left }}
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
            </button>
            <button
              type="button"
              aria-label="Close resources"
              onClick={onClose}
              className={iconButtonClassName}
            >
              <span
                aria-hidden="true"
                className="size-[18px] bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                style={{ maskImage: "url(/icons/map/close-outline.svg)" }}
              />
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
        <PopupDivider />
        <div className="flex max-h-64 min-h-[120px] flex-col gap-0.5 overflow-y-auto px-0 py-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid="resources-library-item"
              data-attached={item.attached ? "true" : "false"}
              onClick={() => {
                if (!item.attached) attachResource(item.id);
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
      </PopupContainer>
      {creating ? (
        <PopupContainer
          ref={createRef}
          role="dialog"
          aria-labelledby={createTitleId}
          data-testid="resources-create"
          style={{ top: createPos.top, left: createPos.left }}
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
                disabled={saving}
                className={`${fieldBoxClassName} shrink-0 cursor-pointer rounded-[4px] border-transparent bg-border-selected px-2 text-white hover:bg-[color-mix(in_srgb,var(--border-selected)_85%,black)] disabled:cursor-default disabled:opacity-40`}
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
