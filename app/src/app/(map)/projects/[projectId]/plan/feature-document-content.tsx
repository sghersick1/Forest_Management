"use client";

import dynamic from "next/dynamic";
import { featurePlanBlocks, featureTemplate } from "./feature-document-blocks";
import { FeaturePlanRenderer } from "./feature-plan-renderer";

export const PlanBlockEditor = dynamic(() => import("./plan-block-editor"), {
  ssr: false,
  loading: () => <p role="status" className="template-body-small px-8 py-4 text-text-secondary">Loading document…</p>,
});

export function FeatureDocumentContent({
  description,
  initialContent,
  canEdit,
  onContentChange,
}: {
  description: string;
  initialContent: unknown[] | undefined;
  canEdit: boolean;
  onContentChange?: (content: unknown[]) => void;
}) {
  const content = featurePlanBlocks(initialContent ?? [], description);

  return (
    <section aria-label="Feature document">
      {description ? (
        <div className="mb-5 px-8">
          <h2 className="template-body-medium-emphasized text-text-primary">Description</h2>
          <p className="template-body-medium mt-1 whitespace-pre-wrap text-text-primary">{description}</p>
        </div>
      ) : null}
      {canEdit ? (
        <PlanBlockEditor initialContent={initialContent === undefined ? featureTemplate : content} canEdit onChange={onContentChange} showAddBlock />
      ) : content.length > 0 ? (
        <div className="px-8">
          <FeaturePlanRenderer blocks={content} />
        </div>
      ) : (
        <p className="template-body-medium px-8 text-text-secondary">No feature plan has been written yet.</p>
      )}
    </section>
  );
}
