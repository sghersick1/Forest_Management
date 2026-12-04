"use client";

/*
 * Stand plan for the selected feature.
 * Loads once when a feature is selected. A browser refresh loads the latest saved plan.
 * Plain paragraphs edit inline like the description. Each edit saves the whole document.
 */

import { useEffect, useRef, useState, type RefObject } from "react";
import { getStandDocument, standAttributeNames, type StandDocument } from "@/lib/maps/stand-documents";
import { saveStandDocument } from "@/lib/maps/stand-document-actions";
import { createClient } from "@/lib/supabase/client";
import type { TextFieldChange } from "@/app/components/texts/text-field-change";
import { useWriteQueue } from "../data/write-queue";
import { useMap } from "../state/map-context";
import { paragraphWithText, standPlanBlocks, type DocumentBlock } from "../../plan/stand-document-blocks";
import { StandPlanRenderer } from "../../plan/stand-plan-renderer";

export function StandPlanPreview({ projectId, standId, description, applyStandDocument, onAttributeNames }: {
  projectId: number;
  standId: string;
  description: string;
  applyStandDocument: RefObject<(content: unknown[]) => void>;
  onAttributeNames: (names: string[]) => void;
}) {
  const { canEdit, reportSaveError } = useMap();
  const [saved, setSaved] = useState<StandDocument | null>(null);
  const [failed, setFailed] = useState(false);
  const queue = useWriteQueue(reportSaveError);
  const loadId = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const id = ++loadId.current;

    getStandDocument(projectId, standId, createClient(), controller.signal).then(
      (document) => {
        if (!controller.signal.aborted && id === loadId.current) setSaved(document);
      },
      () => {
        if (!controller.signal.aborted && id === loadId.current) setFailed(true);
      },
    );

    return () => controller.abort();
  }, [projectId, standId]);

  // A new attribute is already saved. Show that document, and drop a load that started earlier.
  useEffect(() => {
    applyStandDocument.current = (content) => {
      loadId.current += 1;
      setFailed(false);
      setSaved({
        projectId,
        mapFeatureId: standId,
        content,
        editedAt: new Date().toISOString(),
      });
    };
    return () => {
      applyStandDocument.current = () => {};
    };
  }, [applyStandDocument, projectId, standId]);

  useEffect(() => {
    onAttributeNames(standAttributeNames(saved?.content ?? []));
  }, [onAttributeNames, saved]);

  // Shows the edit at once, then queues one save of the whole document.
  const editParagraph = (block: DocumentBlock, change: TextFieldChange) => {
    if (!saved) return;
    const index = saved.content.indexOf(block);
    if (index < 0) return;
    const text = change.action === "delete" ? "" : change.text;
    const content = saved.content.map((item, i) => (i === index ? paragraphWithText(block, text) : item));
    setSaved({ ...saved, content, editedAt: new Date().toISOString() });
    void queue.enqueue(() => saveStandDocument(projectId, standId, content));
  };

  const blocks = saved ? standPlanBlocks(saved.content, description) : [];
  return (
    <>
      {blocks.length ? (
        <section
          aria-label="Stand plan sections"
          className="contents"
          onKeyDown={(event) => event.stopPropagation()}
          onKeyUp={(event) => event.stopPropagation()}
        >
          <StandPlanRenderer blocks={blocks} collapsible onParagraphEdit={canEdit ? editParagraph : undefined} />
        </section>
      ) : null}
      {failed ? <p role="status" className="template-body-small px-2 text-text-secondary">Could not load the stand plan.</p> : null}
    </>
  );
}
