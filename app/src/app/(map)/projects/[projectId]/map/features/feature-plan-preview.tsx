"use client";

/*
 * Feature plan for the selected feature.
 * Loads once when a feature is selected. A browser refresh loads the latest saved plan.
 * Plain paragraphs edit inline like the description. Each edit saves the whole document.
 */

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import {
  deleteFeatureAttributeContent,
  getFeatureDocument,
  renameFeatureAttributeContent,
  featureAttributeNames,
  type FeatureDocument,
} from "@/app/lib/maps/feature-documents";
import { saveFeatureDocument } from "@/app/lib/maps/feature-document-actions";
import { createClient } from "@/app/lib/supabase/client";
import type { TextFieldChange } from "@/app/components/texts/text-field-change";
import { useWriteQueue } from "../shared/write-queue";
import { useMap } from "../shared/map-context";
import { paragraphWithText, featurePlanBlocks, type DocumentBlock } from "../../plan/feature-document-blocks";
import { FeaturePlanRenderer } from "../../plan/feature-plan-renderer";
import { AttributeOptionsMenu } from "./attribute-options-menu";

export function FeaturePlanPreview({ projectId, featureId, description, applyFeatureDocument, onAttributeNames }: {
  projectId: number;
  featureId: string;
  description: string;
  applyFeatureDocument: RefObject<(content: unknown[]) => void>;
  onAttributeNames: (names: string[]) => void;
}) {
  const { canEdit, reportSaveError } = useMap();
  const [saved, setSaved] = useState<FeatureDocument | null>(null);
  const [failed, setFailed] = useState(false);
  const [menu, setMenu] = useState<{ block: DocumentBlock; x: number; y: number } | null>(null);
  const [renaming, setRenaming] = useState<DocumentBlock | null>(null);
  const queue = useWriteQueue(reportSaveError);
  const loadId = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const id = ++loadId.current;

    getFeatureDocument(projectId, featureId, createClient(), controller.signal).then(
      (document) => {
        if (!controller.signal.aborted && id === loadId.current) setSaved(document);
      },
      () => {
        if (!controller.signal.aborted && id === loadId.current) setFailed(true);
      },
    );

    return () => controller.abort();
  }, [projectId, featureId]);

  // A new attribute is already saved. Show that document, and drop a load that started earlier.
  useEffect(() => {
    applyFeatureDocument.current = (content) => {
      loadId.current += 1;
      setFailed(false);
      setSaved({
        projectId,
        mapFeatureId: featureId,
        content,
        editedAt: new Date().toISOString(),
      });
    };
    return () => {
      applyFeatureDocument.current = () => {};
    };
  }, [applyFeatureDocument, projectId, featureId]);

  useEffect(() => {
    onAttributeNames(featureAttributeNames(saved?.content ?? []));
  }, [onAttributeNames, saved]);

  useEffect(() => {
    setMenu(null);
    setRenaming(null);
  }, [featureId]);

  function writeContent(content: unknown[]) {
    if (!saved) return;
    setSaved({ ...saved, content, editedAt: new Date().toISOString() });
    void queue.enqueue(() => saveFeatureDocument(projectId, featureId, content));
  }

  // Shows the edit at once, then queues one save of the whole document.
  const editParagraph = (block: DocumentBlock, change: TextFieldChange) => {
    if (!saved) return;
    const index = saved.content.indexOf(block);
    if (index < 0) return;
    const text = change.action === "delete" ? "" : change.text;
    writeContent(saved.content.map((item, i) => (i === index ? paragraphWithText(block, text) : item)));
  };

  function openAttributeMenu(block: DocumentBlock, event: MouseEvent<HTMLDivElement>) {
    if (!canEdit) return;
    setRenaming(null);
    setMenu({ block, x: event.clientX, y: event.clientY });
  }

  function renameAttribute(block: DocumentBlock, name: string) {
    if (!saved) return;
    const index = saved.content.indexOf(block);
    if (index < 0) {
      setRenaming(null);
      return;
    }
    try {
      writeContent(renameFeatureAttributeContent(saved.content, index, name));
    } catch {
      // Blank or taken names keep the current heading.
    }
    setRenaming(null);
  }

  function deleteAttribute(block: DocumentBlock) {
    if (!saved) return;
    const index = saved.content.indexOf(block);
    if (index < 0) return;
    try {
      writeContent(deleteFeatureAttributeContent(saved.content, index));
    } catch {
      return;
    }
    if (renaming === block) setRenaming(null);
  }

  const blocks = saved ? featurePlanBlocks(saved.content, description) : [];
  return (
    <>
      {blocks.length ? (
        <section
          aria-label="Feature plan sections"
          className="contents"
          onKeyDown={(event) => event.stopPropagation()}
          onKeyUp={(event) => event.stopPropagation()}
        >
          <FeaturePlanRenderer
            blocks={blocks}
            collapsible
            onParagraphEdit={canEdit ? editParagraph : undefined}
            attributeActions={canEdit ? {
              onContextMenu: openAttributeMenu,
              menuBlock: menu?.block ?? null,
              renaming,
              onRename: renameAttribute,
              onRenameCancel: () => setRenaming(null),
            } : undefined}
          />
        </section>
      ) : null}
      {failed ? <p role="status" className="template-body-small px-2 text-text-secondary">Could not load the feature plan.</p> : null}
      {menu ? (
        <AttributeOptionsMenu
          x={menu.x}
          y={menu.y}
          locked={false}
          onRename={() => setRenaming(menu.block)}
          onDelete={() => deleteAttribute(menu.block)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </>
  );
}
