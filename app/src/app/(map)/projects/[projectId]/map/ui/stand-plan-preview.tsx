"use client";

/*
 * Read-only stand plan for the selected feature.
 * Loads once when a feature is selected. A browser refresh loads the latest saved plan.
 */

import { useEffect, useState } from "react";
import { getStandDocument, type StandDocument } from "@/lib/maps/stand-documents";
import { createClient } from "@/lib/supabase/client";
import { standPlanBlocks } from "../../plan/stand-document-blocks";
import { StandPlanRenderer } from "../../plan/stand-plan-renderer";

export function StandPlanPreview({ projectId, standId, description }: {
  projectId: number;
  standId: string;
  description: string;
}) {
  const [saved, setSaved] = useState<StandDocument | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    getStandDocument(projectId, standId, createClient(), controller.signal).then(
      (document) => {
        if (!controller.signal.aborted) setSaved(document);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );

    return () => controller.abort();
  }, [projectId, standId]);

  const blocks = saved ? standPlanBlocks(saved.content, description) : [];
  return (
    <>
      {blocks.length ? (
        <section
          aria-label="Stand plan sections"
          onKeyDown={(event) => event.stopPropagation()}
          onKeyUp={(event) => event.stopPropagation()}
        >
          <StandPlanRenderer blocks={blocks} collapsible />
        </section>
      ) : null}
      {failed ? <p role="status" className="template-body-small px-2 text-text-secondary">Could not load the stand plan.</p> : null}
    </>
  );
}
