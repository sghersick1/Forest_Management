"use client";

/*
 * Select, polygon, and point tools.
 * The thumb slides to the selected tool.
 * Hover or focus shows the name and shortcut above the button.
 */

import { useEffect, useRef, useState } from "react";
import { useMap } from "../state/map-context";
import { ToolTip, useToolTip } from "./tool-tip";

const tools = [
  {
    id: "pointer",
    label: "Select",
    shortcut: "V",
    src: "/icons/map/cursor-pointer.svg",
    width: 27,
    height: 27,
  },
  {
    id: "polygon",
    label: "Polygon",
    shortcut: "P",
    src: "/icons/map/pentagon.svg",
    width: 21,
    height: 21,
  },
  {
    id: "point",
    label: "Point",
    shortcut: "J",
    src: "/icons/map/location.svg",
    width: 24,
    height: 24,
  },
] as const;

const cell = 40;
const springFrequency = 50;

const toolbarMaterial =
  "absolute bottom-2 left-1/2 z-20 -translate-x-1/2 bg-surface-canvas shadow-sm border border-border-map";


// The tool radio group and its sliding thumb.
export function MapToolbar() {
  const { tool, setTool, selectedAction, canEdit } = useMap();
  const index = tools.findIndex((item) => item.id === tool);
  const thumbX = useCriticallyDamped(index * cell);
  const tip = useToolTip();

  if (!canEdit || selectedAction !== null) return null;

  // Moves the tool with the arrow keys.
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (next === 0) return;
    event.preventDefault();
    const wrapped = (index + next + tools.length) % tools.length;
    const nextTool = tools[wrapped];
    setTool(nextTool.id);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[aria-label="${nextTool.label}"]`)
      ?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Map tools"
      onKeyDown={onKeyDown}
      className={`flex rounded-[8px] ${toolbarMaterial}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1 left-1 size-8 rounded-[4px] bg-border-selected will-change-transform"
        style={{ transform: `translate3d(${thumbX}px,0,0)` }}
      />
      {tools.map((item) => {
        const selected = tool === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={item.label}
            aria-keyshortcuts={item.shortcut}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              setTool(item.id);
              tip.dismiss(item.id);
            }}
            onPointerEnter={() => tip.show(item.id, true)}
            onPointerLeave={() => tip.hide(item.id)}
            onPointerDown={() => tip.dismiss(item.id)}
            onFocus={() => tip.show(item.id, false)}
            onBlur={() => tip.hide(item.id)}
            className="relative z-10 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[8px] transition-transform duration-100 ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            <img
              src={item.src}
              alt=""
              width={Math.round(item.width * 0.75)}
              height={Math.round(item.height * 0.75)}
              className={`max-w-none shrink-0 ${selected ? "brightness-0 invert" : ""}`}
            />
            {tip.current?.id === item.id ? (
              <ToolTip
                label={item.label}
                shortcut={item.shortcut}
                animate={tip.current.animate}
                place="above"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

// Slides a value toward a target without overshoot.
function useCriticallyDamped(target: number) {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  const velocityRef = useRef(0);
  const targetRef = useRef(target);

  useEffect(() => {
    targetRef.current = target;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) {
      valueRef.current = target;
      velocityRef.current = 0;
      setValue(target);
      return;
    }

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const offset = valueRef.current - targetRef.current;
      const velocity = velocityRef.current;
      const decay = Math.exp(-springFrequency * dt);
      const impulse = velocity + springFrequency * offset;
      const carried = offset + impulse * dt;
      const nextOffset = carried * decay;
      const nextVelocity = (impulse - springFrequency * carried) * decay;
      const nextValue = targetRef.current + nextOffset;
      valueRef.current = nextValue;
      velocityRef.current = nextVelocity;

      if (Math.abs(offset) < 0.2 && Math.abs(nextVelocity) < 0.2) {
        valueRef.current = targetRef.current;
        velocityRef.current = 0;
        setValue(targetRef.current);
        return;
      }

      setValue(nextValue);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return value;
}
