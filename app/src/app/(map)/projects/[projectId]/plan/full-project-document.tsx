"use client";

import type { ReactNode } from "react";
import { actionsForStand, type ActionFeatureLink } from "@/lib/actions/action-feature-links";
import type { ProjectAction } from "@/lib/actions/actions";
import type { MapFeature } from "@/lib/maps/map-features";
import type { ProjectOverviewFieldKey } from "@/lib/projects/update-project-overview";
import type { ProjectDocumentSection } from "@/lib/projects/project-document-sections";
import { formatAcres, polygonAcres } from "../map/logic/polygon-acres";
import { PlanBlockEditor, StandDocumentContent } from "./stand-document-content";
import { EditableProjectOverview, type OverviewField } from "./editable-project-overview";
import { StandManagementActions } from "../actions/stand-management-actions";

export function FullProjectDocument({
  projectTitle,
  overviewFields,
  features,
  documents,
  actions,
  links,
  actionEditors,
  sections,
  canEdit,
  onSelectStand,
  onContentChange,
  onSectionContentChange,
  onSaveOverviewField,
}: {
  projectTitle: string;
  overviewFields: OverviewField[];
  features: MapFeature[];
  documents: Record<string, unknown[] | undefined>;
  actions: ProjectAction[];
  links: ActionFeatureLink[];
  actionEditors: ReactNode;
  sections: ProjectDocumentSection[];
  canEdit: boolean;
  onSelectStand: (id: string) => void;
  onContentChange: (id: string, content: unknown[]) => void;
  onSectionContentChange: (id: string, content: unknown[]) => void;
  onSaveOverviewField: (key: ProjectOverviewFieldKey, value: string) => Promise<void>;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 sm:px-6">
      <article className="plan-sheet mx-auto min-h-full w-full max-w-[860px] px-5 py-8 sm:px-10">
        <header className="mb-7">
          <p className="template-label-small mb-2 text-(--plan-muted) uppercase">Forest management plan</p>
          <h1 className="template-headline-medium break-words text-(--plan-accent)">{projectTitle}</h1>
        </header>

        <section aria-labelledby="whole-property-overview" className="mb-8 border-b border-border-map pb-7">
          <h2 id="whole-property-overview" className="template-title-medium mb-4 text-(--plan-accent)">Property Overview</h2>
          <EditableProjectOverview fields={overviewFields} canEdit={canEdit} onSave={onSaveOverviewField} />
        </section>

        <section aria-labelledby="whole-stands" className="mb-8 border-b border-border-map pb-7">
          <h2 id="whole-stands" className="template-title-medium mb-4 text-(--plan-accent)">Stands</h2>
          {features.length ? features.map((feature) => {
            const acres = polygonAcres(feature);
            return (
              <section key={feature.id} aria-labelledby={`whole-stand-${feature.id}`} className="mb-7 last:mb-0">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 id={`whole-stand-${feature.id}`} className="template-title-medium text-(--plan-accent)">{feature.name}</h3>
                    {acres !== null ? <p className="template-body-small mt-0.5 text-(--plan-muted)">{formatAcres(acres)}</p> : null}
                  </div>
                  <button type="button" onClick={() => onSelectStand(feature.id)} aria-label={`Focus section for ${feature.name}`} className="template-body-small shrink-0 cursor-pointer rounded bg-(--plan-control) px-2 py-1 text-(--plan-accent) hover:bg-(--plan-selected)">Focus section</button>
                </div>
                <StandDocumentContent
                  description={feature.description}
                  initialContent={documents[feature.id]}
                  canEdit={canEdit}
                  onContentChange={(content) => onContentChange(feature.id, content)}
                />
                <div className="mt-4 px-8">
                  <StandManagementActions actions={actionsForStand(actions, links, feature.id)} />
                </div>
              </section>
            );
          }) : <p className="template-body-medium text-text-secondary">Create a stand on the map to begin its plan.</p>}
        </section>

        <section aria-labelledby="whole-actions">
          <h2 id="whole-actions" className="template-title-medium mb-4 text-(--plan-accent)">Management Actions</h2>
          {actionEditors}
        </section>
        {sections.map((section) => (
          <section key={section.id} className="mt-7 border-t border-border-map pt-7">
            <h2 className="template-title-medium mb-3 text-(--plan-accent)">{section.title}</h2>
            <PlanBlockEditor initialContent={section.content} canEdit={canEdit} onChange={(content) => onSectionContentChange(section.id, content)} />
          </section>
        ))}
      </article>
    </div>
  );
}
