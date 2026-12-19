"use client";

import { useId, useRef, useState } from "react";

export type FeatureOption = { id: string; name: string };

export function AssociatedFeatures({ features, selectedIds, onChange }: {
  features: FeatureOption[];
  selectedIds: string[];
  onChange?: (featureId: string, linked: boolean) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<Partial<Record<string, boolean>>>({});
  const [failed, setFailed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownId = useId();
  const selected = new Set(selectedIds);
  for (const [id, linked] of Object.entries(pending)) {
    if (linked) selected.add(id);
    else selected.delete(id);
  }

  if (!onChange) {
    const names = features.filter((feature) => selected.has(feature.id)).map((feature) => feature.name);
    return (
      <div className="template-body-small break-words text-text-secondary">
        <p className="template-body-small-emphasized text-text-primary">Associated Features</p>
        <p>{names.length ? names.join(", ") : "None"}</p>
      </div>
    );
  }

  const matches = features.filter((feature) => feature.name.toLowerCase().includes(query.trim().toLowerCase()));

  function close() {
    setOpen(false);
    setQuery("");
  }

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape" && open) {
          event.preventDefault();
          close();
          triggerRef.current?.focus();
        }
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? dropdownId : undefined}
        onClick={() => open ? close() : setOpen(true)}
        className="template-body-small-emphasized flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-border-map px-2 py-1.5 text-left text-text-primary hover:bg-surface-actions"
      >
        <span className="whitespace-nowrap">Associated Features</span>
        <span className="template-body-small flex shrink-0 items-center gap-1.5 text-text-secondary">
          <span>{selected.size}<span className="sr-only"> selected</span></span>
          <svg aria-hidden="true" className={open ? "size-3 rotate-180" : "size-3"} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25">
            <path d="m2.5 4.5 3.5 3 3.5-3" />
          </svg>
        </span>
      </button>
      {open ? (
        <div id={dropdownId} role="group" aria-label="Associated Features" className="mt-1 space-y-1 rounded-[4px] border border-border-map bg-surface-canvas p-1.5">
          <input
            autoFocus
            type="search"
            aria-label="Search features"
            placeholder="Search features…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="template-body-small w-full rounded-[4px] border border-border-map px-2 py-1 text-text-primary outline-border-selected"
          />
          <div className="max-h-40 overflow-y-auto">
            {matches.length ? matches.map((feature) => (
              <label key={feature.id} className="template-body-small flex items-center gap-2 rounded-[4px] px-2 py-1 hover:bg-surface-actions">
                <input
                  type="checkbox"
                  checked={selected.has(feature.id)}
                  aria-disabled={Object.hasOwn(pending, feature.id)}
                  onChange={async (event) => {
                    if (Object.hasOwn(pending, feature.id)) return;
                    const linked = event.target.checked;
                    setPending((changes) => ({ ...changes, [feature.id]: linked }));
                    setFailed(false);
                    try {
                      await onChange(feature.id, linked);
                    } catch {
                      setFailed(true);
                    } finally {
                      setPending((changes) => {
                        const next = { ...changes };
                        delete next[feature.id];
                        return next;
                      });
                    }
                  }}
                  className="size-3.5 shrink-0 accent-border-selected"
                />
                <span className="min-w-0 break-words">{feature.name}</span>
              </label>
            )) : <p className="template-body-small px-2 py-1 text-text-secondary">{features.length ? "No matching features." : "No features yet."}</p>}
          </div>
        </div>
      ) : null}
      {failed ? <p role="alert" className="template-label-small mt-1 text-red-700">Could not update associated features.</p> : null}
    </div>
  );
}
