"use client";

import { useState } from "react";
import type { ProjectAction } from "@/app/lib/actions/actions";
import { FeatureManagementActions } from "./actions/feature-management-actions";
import type { MapFeature } from "@/app/lib/maps/map-features";
import { SentenceField } from "@/app/components/texts/sentence-field";
import { polygonAcres, formatAcres } from "../map/features/polygon-acres";
import { FeatureDocumentContent } from "./feature-document-content";

export function FeatureEditor({
  feature,
  actions,
  initialContent,
  canEdit,
  onRename,
  onContentChange,
}: {
  feature: MapFeature;
  actions: ProjectAction[];
  initialContent: unknown[] | undefined;
  canEdit: boolean;
  onRename: (id: string, name: string) => Promise<void>;
  onContentChange: (id: string, content: unknown[]) => void;
}) {
  const [metadataError, setMetadataError] = useState(false);
  const acres = polygonAcres(feature);
  const rename = async (name: string) => {
    setMetadataError(false);
    try {
      await onRename(feature.id, name);
    } catch (error) {
      console.error(error);
      setMetadataError(true);
    }
  };

  return (
    <section aria-label="Feature plan" className="relative min-h-0 flex-1 overflow-y-auto bg-surface-canvas px-2 sm:px-6">
      <div className="mx-auto w-full max-w-[860px] plan-sheet min-h-full pb-8">
        <header className="flex flex-wrap items-start justify-between gap-3 px-8 pt-8 pb-5 sm:pt-10">
          <div className="min-w-0 flex-1">
            <h1 className="template-headline-medium break-words text-text-primary">
              {canEdit ? (
                <SentenceField
                  value={feature.name}
                  ariaLabel="Feature name"
                  className="w-full border-0 bg-transparent p-0 text-left text-text-primary outline-none"
                  onText={(change) => {
                    if (change.action !== "delete" && change.text.trim() && change.text !== feature.name) {
                      void rename(change.text.trim());
                    }
                  }}
                />
              ) : feature.name}
            </h1>
            {acres !== null ? <p className="template-body-small mt-1 text-text-secondary">{formatAcres(acres)}</p> : null}
            {metadataError ? <p role="alert" className="template-body-small text-red-700">Feature name failed to save.</p> : null}
          </div>
        </header>
        <FeatureDocumentContent
          description={feature.description}
          initialContent={initialContent}
          canEdit={canEdit}
          onContentChange={(content) => onContentChange(feature.id, content)}
        />
        <div className="mt-6 border-t border-border-map px-8 pt-4">
          <FeatureManagementActions actions={actions} />
        </div>
      </div>
    </section>
  );
}
