"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createAndOpenProject } from "@/app/lib/projects/create-project";

function isNextRedirect(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

export function NewProjectButton() {
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);

  // Cache Components keeps this page mounted. Clear the click lock when it hides.
  useLayoutEffect(() => {
    busy.current = false;
    return () => {
      busy.current = false;
    };
  }, []);

  return (
    <div className="flex shrink-0 items-center gap-2">
      {error ? (
        <p role="alert" className="template-body-small text-text-tertiary">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        aria-label="Create project"
        onClick={() => {
          if (busy.current) return;
          busy.current = true;
          setError(null);
          void createAndOpenProject()
            .then((message) => {
              if (message) {
                setError(message);
                busy.current = false;
              }
            })
            .catch((caught: unknown) => {
              if (isNextRedirect(caught)) return;
              setError("Could not create the project.");
              busy.current = false;
            });
        }}
        className="template-body-small flex h-7 shrink-0 cursor-pointer items-center rounded-[6px] bg-border-selected px-3 text-white shadow-[inset_0_0_0_1px_var(--border-map)] hover:bg-[color-mix(in_srgb,var(--border-selected)_85%,black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-selected"
      >
        Create
      </button>
    </div>
  );
}
