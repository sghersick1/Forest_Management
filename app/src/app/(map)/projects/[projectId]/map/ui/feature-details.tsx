"use client";

/*
 * Title and description for the selected feature.
 * The card mounts this only while a feature is selected.
 */

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { ParagraphField } from "@/app/components/texts/paragraph-field";
import type { TextFieldChange } from "@/app/components/texts/text-field-change";
import { useMap } from "../state/map-context";
import { useFeatureEdits } from "../state/feature-edits";
import { AttributeOptionsMenu } from "./attribute-options-menu";
import { detailsThumb } from "./feature-details-thumb";
import { FeatureName } from "./feature-name";
import { FeaturePlanPreview } from "./feature-plan-preview";

const titleClassName =
  "template-body-small block w-full cursor-text break-words border-0 bg-transparent p-0 text-left whitespace-normal text-text-primary";

const descriptionClassName =
  "template-body-small box-border block min-h-[1lh] w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-left text-text-primary shadow-none outline-none field-sizing-content";

function attributeCardClass(selected: boolean) {
  return `shrink-0 rounded-[4px] border ${selected ? "border-border-selected" : "border-border-map"} bg-surface-canvas px-1.5 py-1 outline-none focus-within:border-border-selected`;
}

// Title and description for the selected polygon.
export function FeatureDetails({ applyFeatureDocument, onAttributeNames }: {
  applyFeatureDocument: RefObject<(content: unknown[]) => void>;
  onAttributeNames: (names: string[]) => void;
}) {
  const {
    projectId,
    features,
    selectedFeature,
    canEdit,
  } = useMap();
  const { describeFeature } = useFeatureEdits();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [lockedMenu, setLockedMenu] = useState<{ card: "title" | "description"; x: number; y: number } | null>(null);
  useDetailsThumb(scrollerRef, contentRef, thumbRef);
  useEffect(() => {
    setLockedMenu(null);
  }, [selectedFeature]);
  if (selectedFeature === null) return null;

  const feature = features.find((item) => String(item.id) === selectedFeature);
  if (!feature) return null;

  const featureName = typeof feature.properties.name === "string" ? feature.properties.name : "";
  const description = typeof feature.properties.description === "string" ? feature.properties.description : "";

  function openLockedMenu(card: "title" | "description") {
    return (event: ReactMouseEvent<HTMLDivElement>) => {
      if (!canEdit) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.focus({ preventScroll: true });
      setLockedMenu({ card, x: event.clientX, y: event.clientY });
    };
  }

  return (
    <div className="feature-details-scope relative min-h-0 flex-1">
      <div ref={scrollerRef} className="feature-details-scroll h-full min-h-0 overflow-y-auto bg-surface-neutral pt-1.5">
        <div ref={contentRef} className="flex flex-col gap-1.5">
          <div tabIndex={canEdit ? -1 : undefined} className={attributeCardClass(lockedMenu?.card === "title")} onContextMenu={openLockedMenu("title")}>
            <p className="template-label-xs text-text-tertiary">Title</p>
            <FeatureName
              key={selectedFeature}
              id={selectedFeature}
              name={featureName}
              features={features}
              activate="click"
              className={titleClassName}
            />
          </div>
          <div tabIndex={canEdit ? -1 : undefined} className={attributeCardClass(lockedMenu?.card === "description")} onContextMenu={openLockedMenu("description")}>
            <p className="template-label-xs text-text-tertiary">Description</p>
            <ParagraphField
              key={selectedFeature}
              value={description}
              placeholder=""
              className={descriptionClassName}
              readOnly={!canEdit}
              onText={(change) => saveDescription(selectedFeature, change, describeFeature)}
            />
          </div>
          {feature.geometry.type === "Polygon" ? (
            <FeaturePlanPreview
              key={selectedFeature}
              projectId={projectId}
              featureId={selectedFeature}
              description={description}
              applyFeatureDocument={applyFeatureDocument}
              onAttributeNames={onAttributeNames}
            />
          ) : null}
        </div>
      </div>
      {lockedMenu ? (
        <AttributeOptionsMenu
          x={lockedMenu.x}
          y={lockedMenu.y}
          locked
          onRename={() => {}}
          onDelete={() => {}}
          onClose={() => setLockedMenu(null)}
        />
      ) : null}
      <div
        className="absolute inset-y-0 right-0 z-10 w-1.5"
        onPointerDown={(event) => dragDetailsThumb(event, scrollerRef.current, thumbRef.current)}
      >
        <div
          ref={thumbRef}
          aria-hidden="true"
          hidden
          className="feature-details-thumb absolute top-0 right-px w-1 rounded-full bg-surface-header"
        />
      </div>
    </div>
  );
}

// Paints the thumb in the right padding without re-rendering the fields.
// Script sizes it when the panel or its content resizes. A CSS scroll timeline moves it,
// so it never trails the scroll. Browsers without scroll timelines move it on each scroll.
function useDetailsThumb(
  scrollerRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
  thumbRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const el = scrollerRef.current;
    const content = contentRef.current;
    const thumb = thumbRef.current;
    if (!el || !content || !thumb) return;
    const timeline = CSS.supports("animation-timeline: --a");
    const paint = () => {
      const next = detailsThumb(el.scrollHeight, el.clientHeight, el.scrollTop);
      thumb.hidden = next === null;
      if (!next) return;
      thumb.style.height = `${next.height}px`;
      thumb.style.setProperty("--thumb-travel", `${next.travel}px`);
      if (!timeline) thumb.style.transform = `translateY(${next.top}px)`;
    };
    paint();
    if (!timeline) el.addEventListener("scroll", paint, { passive: true });
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    observer.observe(content);
    return () => {
      el.removeEventListener("scroll", paint);
      observer.disconnect();
    };
  }, [scrollerRef, contentRef, thumbRef]);
}

// Drag moves with the pointer. A click on the padding jumps the thumb there.
function dragDetailsThumb(
  event: ReactPointerEvent<HTMLDivElement>,
  scroller: HTMLDivElement | null,
  thumb: HTMLDivElement | null,
) {
  const trackEl = event.currentTarget;
  if (!scroller || !thumb || thumb.hidden) return;
  event.preventDefault();
  const track = trackEl.getBoundingClientRect();
  const thumbBox = thumb.getBoundingClientRect();
  const overflow = scroller.scrollHeight - scroller.clientHeight;
  const travel = track.height - thumbBox.height;
  if (overflow <= 0 || travel <= 0) return;
  const onThumb = event.clientY >= thumbBox.top && event.clientY <= thumbBox.bottom;
  const jump = (clientY: number) => {
    const next = ((clientY - track.top - thumbBox.height / 2) / travel) * overflow;
    scroller.scrollTop = Math.min(overflow, Math.max(0, next));
  };
  const startY = event.clientY;
  const startScroll = scroller.scrollTop;
  if (!onThumb) jump(event.clientY);
  trackEl.setPointerCapture(event.pointerId);
  const onMove = (move: PointerEvent) => {
    if (onThumb) {
      scroller.scrollTop = startScroll + ((move.clientY - startY) / travel) * overflow;
      return;
    }
    jump(move.clientY);
  };
  const onUp = () => {
    trackEl.removeEventListener("pointermove", onMove);
    trackEl.removeEventListener("pointerup", onUp);
  };
  trackEl.addEventListener("pointermove", onMove);
  trackEl.addEventListener("pointerup", onUp);
}

// An empty description is stored as an empty string.
function saveDescription(
  id: string,
  change: TextFieldChange,
  describeFeature: (id: string, description: string) => void,
) {
  describeFeature(id, change.action === "delete" ? "" : change.text);
}
