"use client";

/*
 * Compact on/off switch for the parcels layer.
 * The thumb stays pinned to the track and slides with transform.
 */

import { useState } from "react";

const travelPx = 14;

// iOS-style switch: press stretches the thumb, then it slides to the new side.
export function ParcelSwitch({
  checked,
  onCheckedChange,
  labelledBy,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  labelledBy: string;
}) {
  const [pressed, setPressed] = useState(false);

  function releasePress() {
    setPressed(false);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onPointerDown={() => setPressed(true)}
      onPointerUp={releasePress}
      onPointerCancel={releasePress}
      onLostPointerCapture={releasePress}
      onClick={(event) => {
        event.stopPropagation();
        onCheckedChange(!checked);
      }}
      className={`relative h-[18px] w-8 shrink-0 cursor-pointer rounded-full transition-colors duration-300 ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected motion-reduce:transition-none ${
        checked ? "bg-border-selected" : "bg-surface-control"
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute top-0.5 left-0.5 size-3.5 rounded-full bg-surface-canvas shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
        style={{
          transform: `translateX(${checked ? travelPx : 0}px) scaleX(${pressed ? 1.12 : 1})`,
          transformOrigin: checked ? "right center" : "left center",
        }}
      />
    </button>
  );
}
