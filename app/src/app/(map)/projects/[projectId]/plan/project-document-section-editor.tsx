"use client";

import { useState } from "react";
import type { ProjectDocumentSection } from "@/app/lib/projects/project-document-sections";
import { updateProjectDocumentSection } from "@/app/lib/projects/project-document-sections";
import { SentenceField } from "@/app/components/texts/sentence-field";
import { PlanBlockEditor } from "./feature-document-content";

export function ProjectDocumentSectionEditor({
  projectId,
  section,
  canEdit,
  onRename,
  onContentChange,
}: {
  projectId: number;
  section: ProjectDocumentSection;
  canEdit: boolean;
  onRename: (title: string) => void;
  onContentChange: (content: unknown[]) => void;
}) {
  const [titleError, setTitleError] = useState(false);

  async function rename(title: string) {
    if (!title || title === section.title) return;
    setTitleError(false);
    try {
      await updateProjectDocumentSection(projectId, section.id, { title });
      onRename(title);
    } catch (error) {
      console.error(error);
      setTitleError(true);
    }
  }

  return (
    <section className="relative min-h-0 flex-1 overflow-y-auto px-2 sm:px-6">
      <div className="mx-auto w-full max-w-[860px] plan-sheet min-h-full py-8">
        <div className="border-b border-border-map px-8 pb-3">
          <h1 className="template-title-large text-text-primary">
            {canEdit ? (
              <SentenceField
                value={section.title}
                ariaLabel="Section title"
                onText={(change) => {
                  if (change.action !== "delete") void rename(change.text.trim());
                }}
              />
            ) : section.title}
          </h1>
          {titleError ? <p role="alert" className="template-body-small text-red-700">Section title failed to save.</p> : null}
        </div>
        <div className="mt-4">
          <PlanBlockEditor initialContent={section.content} canEdit={canEdit} onChange={onContentChange} showAddBlock />
        </div>
      </div>
    </section>
  );
}
