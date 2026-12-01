"use client";

/*
 * Personal Resources library popup for the open action.
 */

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  filterLibraryBySearch,
  libraryItemsWithAttached,
} from "@/lib/resources/action-resource-links";
import { useMap } from "../state/map-context";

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
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const library = useMemo(
    () =>
      resources
        .filter((resource) => resource.ownerId === currentUserId)
        .map((resource) => ({ id: resource.id, title: resource.title })),
    [resources, currentUserId],
  );
  const filtered = filterLibraryBySearch(library, query);
  const items = libraryItemsWithAttached(filtered, actionResourceLinks, selectedAction);

  useEffect(() => {
    function place() {
      if (!anchor) return;
      const box = anchor.getBoundingClientRect();
      const width = 280;
      const left = Math.min(Math.max(8, box.right - width), window.innerWidth - width - 8);
      const top = Math.min(box.bottom + 8, window.innerHeight - 320);
      setPosition({ top, left });
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function onPointer(event: PointerEvent) {
      if (!panelRef.current?.contains(event.target as Node) && event.target !== anchor) {
        onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [anchor, onClose]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createAndAttachResource({ title, url, description });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save resource.");
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      data-testid="resources-library"
      style={{ top: position.top, left: position.left }}
      className="fixed z-50 flex w-[280px] flex-col overflow-hidden rounded-[8px] border border-border-map bg-surface-canvas shadow-[0px_8px_24px_0px_rgba(0,0,0,0.12)]"
    >
      <div className="flex h-8 shrink-0 items-center gap-0.5 border-b border-border-map py-0 pr-1 pl-3">
        <p id={titleId} className="template-body-small min-w-0 flex-1 text-text-primary">
          Resources
        </p>
        <button
          type="button"
          aria-label="Add resource"
          onClick={() => {
            setCreating(true);
            setError(null);
          }}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary hover:bg-surface-translucent-placeholder-2"
        >
          <span
            aria-hidden="true"
            className="size-4 bg-current mask-[url(/icons/map/add-outline.svg)] mask-center mask-no-repeat mask-size-contain"
          />
        </button>
        <button
          type="button"
          aria-label="Close resources"
          onClick={onClose}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[4px] bg-surface-translucent-placeholder-2 text-text-primary"
        >
          <span
            aria-hidden="true"
            className="size-4 bg-current mask-[url(/icons/map/action-close.svg)] mask-center mask-no-repeat mask-size-contain"
          />
        </button>
      </div>
      {creating ? (
        <form onSubmit={onSave} className="flex flex-col gap-2 px-3 py-3">
          <label className="template-body-small flex flex-col gap-1 text-text-tertiary">
            Resource title
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="template-body-small rounded-[4px] border border-border-map bg-surface-canvas px-2 py-1.5 text-text-primary outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected"
            />
          </label>
          <label className="template-body-small flex flex-col gap-1 text-text-tertiary">
            Resource URL
            <input
              required
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
              className="template-body-small rounded-[4px] border border-border-map bg-surface-canvas px-2 py-1.5 text-text-primary outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected"
            />
          </label>
          <label className="template-body-small flex flex-col gap-1 text-text-tertiary">
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              className="template-body-small resize-none rounded-[4px] border border-border-map bg-surface-canvas px-2 py-1.5 text-text-primary outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected"
            />
          </label>
          {error ? (
            <p role="alert" className="template-body-small text-text-primary">
              {error}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="template-body-small cursor-pointer rounded-[4px] px-2 py-1 text-text-tertiary hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="template-body-small cursor-pointer rounded-[4px] bg-text-primary px-2 py-1 text-surface-canvas disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save resource"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex h-8 shrink-0 items-center gap-2 border-b border-border-map px-3">
            <Image src="/icons/map/search-outline.svg" alt="" width={14} height={14} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search resources"
              className="template-body-small min-w-0 flex-1 border-0 bg-transparent text-text-primary outline-none placeholder:text-text-tertiary"
            />
          </div>
          <div className="flex max-h-64 min-h-[120px] flex-col gap-0.5 overflow-y-auto px-1.5 py-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid="resources-library-item"
                data-attached={item.attached ? "true" : "false"}
                onClick={() => {
                  if (!item.attached) attachResource(item.id);
                }}
                className={`flex w-full cursor-pointer items-center gap-1 rounded-[6px] p-0.5 text-left ${
                  item.attached
                    ? "bg-surface-translucent-placeholder-2"
                    : "hover:bg-surface-translucent-placeholder-2"
                }`}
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
        </>
      )}
    </div>,
    document.body,
  );
}
