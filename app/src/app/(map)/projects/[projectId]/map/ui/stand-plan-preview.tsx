"use client";

import { useEffect, useState } from "react";
import { getStandDocument, type StandDocument } from "@/lib/maps/stand-documents";
import { createClient } from "@/lib/supabase/client";
import { standPlanBlocks } from "../../plan/stand-document-blocks";
import { StandPlanRenderer } from "../../plan/stand-plan-renderer";

const refreshInterval = 10_000;

export function StandPlanPreview({ projectId, standId, description }: {
  projectId: number;
  standId: string;
  description: string;
}) {
  const [saved, setSaved] = useState<StandDocument | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let reading = false;

    async function refresh() {
      if (reading) return;
      reading = true;
      try {
        const next = await getStandDocument(projectId, standId, createClient(), controller.signal);
        if (controller.signal.aborted) return;
        setSaved(next);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        reading = false;
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void refresh();
    }

    void refresh();
    const timer = window.setInterval(refreshWhenVisible, refreshInterval);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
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
      {failed ? <p role="status" className="template-body-small px-2 text-text-secondary">{saved ? "Could not refresh the stand plan." : "Could not load the stand plan."}</p> : null}
    </>
  );
}
