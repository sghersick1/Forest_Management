"use client";

/*
 * Floating title and description for the selected feature.
 * The card is pinned 16px from the top of the map and from the Features sidebar.
 * The bottom edge changes its height. The shortest height is 80px.
 * Expanding fills the map with 16px of space on each side.
 * Expand and collapse ease width and height from the top-left corner.
 */

import { useEffect, useRef, useState } from "react";
import type { GeoJSONStoreFeatures } from "terra-draw";
import { FeatureAddMenu } from "./feature-add-menu";
import { FeatureDetails } from "./feature-details";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import { useMap } from "../shared/map-context";

const cardWidth = 264;
const defaultHeight = 296;
const minHeight = 80;
const inset = 16;

const iconButtonClassName =
  "relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-text-primary transition-colors duration-200 ease-in-out hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary";

const geometryLabels: Partial<Record<GeoJSONStoreFeatures["geometry"]["type"], string>> = {
  Polygon: "Polygon",
};

// The feature details card. It is absent until a feature is selected.
export function FeatureDetailsPanel() {
  const { features, selectedFeature, setSelectedFeature, canEdit } = useMap();
  if (selectedFeature === null) return null;
  const feature = features.find((item) => String(item.id) === selectedFeature);
  return (
    <Card
      typeLabel={feature ? (geometryLabels[feature.geometry.type] ?? null) : null}
      canEdit={canEdit}
      onClose={() => setSelectedFeature(null)}
    />
  );
}

// A new card starts condensed. The height set by dragging stays through expand and collapse.
function Card({ typeLabel, canEdit, onClose }: { typeLabel: string | null; canEdit: boolean; onClose: () => void }) {
  const tip = useToolTip();
  const applyFeatureDocument = useRef<(content: unknown[]) => void>(() => {});
  const [attributeNames, setAttributeNames] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [height, setHeight] = useState(defaultHeight);
  const [sizePhase, setSizePhase] = useState<"idle" | "run">("idle");
  const resize = useRef<{ startY: number; startHeight: number } | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const targetExpandedRef = useRef(false);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove("panel-resizing");
    };
  }, []);

  // Arm the transition on the current size, then change size. One style change skips the animation.
  function toggleExpanded() {
    const next = !targetExpandedRef.current;
    targetExpandedRef.current = next;
    const panel = panelRef.current;
    if (!panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setExpanded(next);
      setSizePhase("idle");
      return;
    }
    if (!panel.classList.contains("is-toggling-size")) {
      panel.classList.add("is-toggling-size");
      void panel.offsetWidth;
    }
    setExpanded(next);
    setSizePhase("run");
  }

  function onSizeTransitionEnd(event: React.TransitionEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== "width") return;
    if (targetExpandedRef.current !== expanded) return;
    setSizePhase("idle");
  }

  function onResizePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const visualHeight = panelRef.current?.getBoundingClientRect().height;
    const startHeight = visualHeight === undefined ? height : Math.round(visualHeight);
    if (visualHeight !== undefined) setHeight(startHeight);
    setSizePhase("idle");
    resize.current = { startY: event.clientY, startHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("panel-resizing");
  }

  function onResizePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = resize.current;
    const map = event.currentTarget.parentElement?.parentElement;
    if (!start || !map) return;
    const next = start.startHeight + event.clientY - start.startY;
    setHeight(Math.round(Math.min(Math.max(next, minHeight), map.clientHeight - 2 * inset)));
  }

  function onResizePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    resize.current = null;
    document.documentElement.classList.remove("panel-resizing");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const style = {
    top: inset,
    left: `calc(var(--map-left-width, 0px) + ${inset}px)`,
    width: expanded
      ? `calc(100% - var(--map-left-width, 0px) - var(--map-right-width, 0px) - ${inset * 2}px)`
      : cardWidth,
    height: expanded ? `calc(100% - ${inset * 2}px)` : height,
  };

  return (
    <aside
      ref={panelRef}
      aria-label="Feature details"
      style={style}
      onTransitionEnd={onSizeTransitionEnd}
      className={`feature-details-panel rounded-none border border-border-map bg-surface-neutral shadow-lg absolute z-20 flex max-h-[calc(100%-2rem)] min-h-0 flex-col overflow-hidden${sizePhase === "idle" ? "" : " is-toggling-size"}`}
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border-map bg-surface-canvas pr-1.5 pl-3">
        <span className="template-body-small min-w-0 flex-1 truncate text-text-primary">{typeLabel}</span>
        <div className="flex items-center gap-0.5">
          {canEdit ? (
            <FeatureAddMenu
              className={iconButtonClassName}
              attributeNames={attributeNames}
              onCreated={(content) => applyFeatureDocument.current(content)}
              tipBind={tip.bind("add")}
            >
              <PanelIcon src="/icons/map/add-field.svg" size="size-6" />
              {tip.current?.id === "add" ? <ToolTip label="Add..." animate={tip.current.animate} /> : null}
            </FeatureAddMenu>
          ) : null}
          <button
            type="button"
            aria-label={expanded ? "Collapse feature details" : "Expand feature details"}
            aria-expanded={expanded}
            {...tip.bind("expand")}
            onClick={toggleExpanded}
            className={iconButtonClassName}
          >
            <PanelIcon src={expanded ? "/icons/map/collapse-document.svg" : "/icons/map/open-document.svg"} size="size-[22px]" />
            {tip.current?.id === "expand" ? (
              <ToolTip label={expanded ? "Collapse" : "Expand"} animate={tip.current.animate} />
            ) : null}
          </button>
          <button type="button" aria-label="Close feature details" {...tip.bind("close")} onClick={onClose} className={iconButtonClassName}>
            <PanelIcon src="/icons/map/close-outline.svg" size="size-[18px]" />
            {tip.current?.id === "close" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
          </button>
        </div>
      </div>
      <FeatureDetails applyFeatureDocument={applyFeatureDocument} onAttributeNames={setAttributeNames} />
      {expanded ? null : (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize feature details"
          aria-valuemin={minHeight}
          aria-valuenow={height}
          tabIndex={0}
          onPointerDown={onResizePointerDown}
          onPointerMove={onResizePointerMove}
          onPointerUp={onResizePointerUp}
          onPointerCancel={onResizePointerUp}
          className="absolute inset-x-0 bottom-0 z-20 h-2 cursor-row-resize touch-none"
        />
      )}
    </aside>
  );
}

function PanelIcon({ src, size = "size-4" }: { src: string; size?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${size} bg-current [mask-mode:alpha] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]`}
      style={{ maskImage: `url(${src})` }}
    />
  );
}
