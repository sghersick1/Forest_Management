"use client";

import type { PartialBlock } from "@blocknote/core";
import { SuggestionMenu } from "@blocknote/core/extensions";
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
import "@blocknote/mantine/style.css";
import "./plan-block-editor.css";

export default function PlanBlockEditor({
  initialContent,
  canEdit,
  onChange,
  showAddBlock = false,
}: {
  initialContent: unknown[];
  canEdit: boolean;
  onChange?: (content: unknown[]) => void;
  showAddBlock?: boolean;
}) {
  const editor = useCreateBlockNote({
    initialContent: initialContent.length ? initialContent as PartialBlock[] : undefined,
  });

  function addBlock() {
    const last = editor.document.at(-1);
    if (!last) return;
    const block = last.type === "paragraph" && last.content.length === 0 && last.children.length === 0
      ? last
      : editor.insertBlocks([{ type: "paragraph" }], last, "after")[0];
    editor.setTextCursorPosition(block, "end");
    editor.focus();
    editor.getExtension(SuggestionMenu)?.openSuggestionMenu("/");
  }

  return (
    <div className="plan-block-editor">
      <BlockNoteView
        editor={editor}
        editable={canEdit}
        theme="light"
        onChange={canEdit && onChange ? (changedEditor) => onChange(changedEditor.document) : undefined}
      />
      {canEdit && showAddBlock ? (
        <button type="button" onClick={addBlock} className="template-body-small ml-8 mt-3 cursor-pointer rounded-[4px] border border-border-map px-2.5 py-1.5 text-text-primary hover:bg-surface-actions">
          + Add Block
        </button>
      ) : null}
    </div>
  );
}
