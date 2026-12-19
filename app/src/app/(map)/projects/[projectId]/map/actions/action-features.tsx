"use client";

/*
 * Linked features for the open action.
 * The list shows only features already linked. The minus unlinks one.
 */

import Image from "next/image";
import { useEffect, useLayoutEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PopupContainer, PopupDivider } from "@/app/components/popup/popup";
import { useMap } from "../shared/map-context";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import { placeBesideSidebar, trackBesideSidebar } from "../shared/sidebar-popup-position";

const iconButtonClassName =
  "relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const panelClassName = "fixed z-50 flex w-[280px] flex-col overflow-hidden";

const panelHeaderClassName = "flex h-8 shrink-0 items-center justify-between px-1";

export function ActionFeatures({
  anchor,
  onClose,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const { features, linkedFeatureIds, toggleLinkedFeature } = useMap();
  const tip = useToolTip();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const linked = new Set(linkedFeatureIds);
    return features.flatMap((feature) => {
      const id = String(feature.id);
      if (!linked.has(id)) return [];
      const name = typeof feature.properties.name === "string" ? feature.properties.name : id;
      if (needle && !name.toLowerCase().includes(needle)) return [];
      return [{ id, name }];
    });
  }, [features, linkedFeatureIds, query]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    return trackBesideSidebar(anchor, panel, () => {
      const pos = placeBesideSidebar(anchor, panel);
      panel.style.top = `${pos.top}px`;
      panel.style.left = `${pos.left}px`;
    });
  }, [anchor]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined" || !anchor) return null;

  return createPortal(
    <PopupContainer
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      data-testid="select-features"
      className={panelClassName}
    >
      <div className={panelHeaderClassName}>
        <p
          id={titleId}
          className="template-body-small min-w-0 flex-1 truncate px-2 text-text-primary"
        >
          Select Features
        </p>
        <button
          type="button"
          aria-label="Close select features"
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
      <PopupDivider />
      <div className="flex h-8 shrink-0 items-center gap-2 px-3">
        <Image src="/icons/map/search-outline.svg" alt="" width={14} height={14} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search"
          aria-label="Search features"
          className="template-body-small min-w-0 flex-1 border-0 bg-transparent text-text-primary outline-none placeholder:text-text-tertiary"
        />
      </div>
      {/* No bottom margin: the list below runs flush from this divider to the popup border. */}
      <div aria-hidden="true" className="-mx-1.5 mt-1.5 border-t border-border-map" />
      <div className="-mx-1.5 -mb-1.5 max-h-64 min-h-[120px] overflow-y-auto">
        <div className="flex flex-col gap-0.5 px-1.5 py-2">
        {items.map((item) => (
          <div
            key={item.id}
            data-testid="select-features-item"
            data-link-feature=""
            className="group flex w-full items-stretch gap-1 rounded-[4px] bg-surface-canvas px-[6.2px] text-left hover:bg-surface-translucent-placeholder-2"
          >
            <span className="flex size-6 shrink-0 items-center justify-center self-center">
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 bg-text-tertiary [mask-image:url(/icons/map/pentagon.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
              />
            </span>
            <span className="template-body-small min-w-0 flex-1 self-center truncate text-text-primary">
              {item.name}
            </span>
            <button
              type="button"
              aria-label={`Unlink ${item.name}`}
              onClick={() => toggleLinkedFeature(item.id)}
              className="hidden size-6 shrink-0 cursor-pointer items-center justify-center self-center rounded-[4px] group-hover:flex hover:bg-surface-translucent-placeholder-2 focus-visible:flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
            >
              <img src="/icons/map/minus.svg" alt="" width={18} height={18} className="block size-[18px] shrink-0" />
            </button>
          </div>
        ))}
        </div>
      </div>
    </PopupContainer>,
    document.body,
  );
}
