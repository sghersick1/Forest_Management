"use client";

import { useId, useRef, useState } from "react";

export type StandOption = { id: string; name: string };

export function AssociatedStands({ stands, selectedIds, onChange }: {
  stands: StandOption[];
  selectedIds: string[];
  onChange?: (standId: string, linked: boolean) => Promise<void>;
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
    const names = stands.filter((stand) => selected.has(stand.id)).map((stand) => stand.name);
    return (
      <div className="template-body-small break-words text-text-secondary">
        <p className="template-body-small-emphasized text-text-primary">Associated Features</p>
        <p>{names.length ? names.join(", ") : "None"}</p>
      </div>
    );
  }

  const matches = stands.filter((stand) => stand.name.toLowerCase().includes(query.trim().toLowerCase()));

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
            {matches.length ? matches.map((stand) => (
              <label key={stand.id} className="template-body-small flex items-center gap-2 rounded-[4px] px-2 py-1 hover:bg-surface-actions">
                <input
                  type="checkbox"
                  checked={selected.has(stand.id)}
                  aria-disabled={Object.hasOwn(pending, stand.id)}
                  onChange={async (event) => {
                    if (Object.hasOwn(pending, stand.id)) return;
                    const linked = event.target.checked;
                    setPending((changes) => ({ ...changes, [stand.id]: linked }));
                    setFailed(false);
                    try {
                      await onChange(stand.id, linked);
                    } catch {
                      setFailed(true);
                    } finally {
                      setPending((changes) => {
                        const next = { ...changes };
                        delete next[stand.id];
                        return next;
                      });
                    }
                  }}
                  className="size-3.5 shrink-0 accent-border-selected"
                />
                <span className="min-w-0 break-words">{stand.name}</span>
              </label>
            )) : <p className="template-body-small px-2 py-1 text-text-secondary">{stands.length ? "No matching features." : "No features yet."}</p>}
          </div>
        </div>
      ) : null}
      {failed ? <p role="alert" className="template-label-small mt-1 text-red-700">Could not update associated features.</p> : null}
    </div>
  );
}
