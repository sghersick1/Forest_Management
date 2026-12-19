"use client";

import { useState } from "react";
import type { ProjectAction } from "@/app/lib/actions/actions";
import { linkedFeatureIds, type ActionFeatureLink } from "@/app/lib/actions/action-feature-links";
import { ActionDescriptionField } from "../actions/action-description";
import { AssociatedFeatures, type FeatureOption } from "../actions/associated-features";
import { SentenceField } from "@/app/components/texts/sentence-field";

export function ProjectActionEditor({
  action,
  canEdit,
  autoEdit,
  onEditFocus,
  features,
  links,
  onLink,
  onRename,
  onDescribe,
}: {
  action: ProjectAction;
  canEdit: boolean;
  autoEdit: boolean;
  onEditFocus: () => void;
  features: FeatureOption[];
  links: ActionFeatureLink[];
  onLink: (id: number, featureId: string, linked: boolean) => Promise<void>;
  onRename: (id: number, name: string) => Promise<void>;
  onDescribe: (id: number, description: string) => Promise<void>;
}) {
  const [error, setError] = useState(false);

  const save = async (operation: () => Promise<void>) => {
    setError(false);
    try {
      await operation();
    } catch (saveError) {
      console.error(saveError);
      setError(true);
    }
  };

  const textEditable = canEdit && action.templateId === null;

  return (
    <section className="border-b border-border-map pb-5 last:border-0">
      {textEditable ? (
        <SentenceField
          value={action.name}
          ariaLabel="Action name"
          autoEdit={autoEdit}
          onEditFocus={onEditFocus}
          className="template-body-large-emphasized rounded px-1 text-left text-text-primary"
          onText={(change) => {
            if (change.action !== "delete" && change.text.trim() && change.text !== action.name) {
              void save(() => onRename(action.id, change.text.trim()));
            }
          }}
        />
      ) : (
        <h3 className="template-body-large-emphasized text-text-primary">{action.name}</h3>
      )}
      <div className="mt-2 space-y-2">
        <ActionDescriptionField
          value={action.description}
          name={action.name}
          onSave={textEditable ? (description) => onDescribe(action.id, description) : undefined}
        />
        <AssociatedFeatures
          features={features}
          selectedIds={linkedFeatureIds(links, action.id, features.map((feature) => feature.id))}
          onChange={canEdit ? (featureId, linked) => onLink(action.id, featureId, linked) : undefined}
        />
      </div>
      {error ? <p role="alert" className="template-label-small mt-1 text-red-700">Could not save this action.</p> : null}
    </section>
  );
}
