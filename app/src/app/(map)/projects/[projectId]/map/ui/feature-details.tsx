"use client";

import { ParagraphField } from "@/app/components/texts/paragraph-field";
import { actionsForStand } from "@/lib/actions/action-feature-links";
import { StandManagementActions } from "../../actions/stand-management-actions";
import { useMap } from "../state/map-context";
import { polygonAcres, formatAcres } from "../logic/polygon-acres";
import { FeatureName } from "./feature-name";
import { MapPlanLink } from "./map-plan-link";
import { StandPlanPreview } from "./stand-plan-preview";

const titleClassName =
  "template-body-small-emphasized block w-full break-words border-0 bg-transparent p-0 text-left whitespace-normal text-text-primary";

const fieldCardClassName =
  "shrink-0 rounded-[4px] border border-border-map bg-surface-canvas px-2 py-1 focus-within:border-border-selected";

export function FeatureDetails() {
  const {
    projectId, canEditStands, features, selectedFeature, describeFeature, actions, actionFeatureLinks,
    setRightSidebarOpen, setSelectedAction, setHoverAction,
  } = useMap();
  const feature = features.find((item) => String(item.id) === selectedFeature);
  if (selectedFeature === null || !feature) return null;

  const featureName = typeof feature.properties.name === "string" ? feature.properties.name : "";
  const description = typeof feature.properties.description === "string" ? feature.properties.description : "";
  const acres = polygonAcres(feature);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-1.5 pb-3">
      <div className={fieldCardClassName}>
        <p className="template-label-xs text-text-secondary">Title</p>
        {canEditStands ? (
          <FeatureName
            key={selectedFeature}
            id={selectedFeature}
            name={featureName}
            features={features}
            activate="click"
            className={`cursor-text ${titleClassName}`}
          />
        ) : (
          <p className={titleClassName}>{featureName}</p>
        )}
        {acres !== null ? <p className="template-body-small mt-0.5 text-text-secondary">{formatAcres(acres)}</p> : null}
      </div>
      <div className={fieldCardClassName}>
        <p className="template-label-xs text-text-secondary">Description</p>
        {canEditStands ? (
          <ParagraphField
            key={selectedFeature}
            value={description}
            className="template-body-small block w-full resize-none border-0 bg-transparent py-1 text-text-primary outline-none placeholder:text-text-secondary field-sizing-content"
            onText={(change) => describeFeature(selectedFeature, change.action === "delete" ? "" : change.text)}
          />
        ) : (
          <p className="template-body-small whitespace-pre-wrap text-text-primary">{description || "—"}</p>
        )}
      </div>
      {feature.geometry.type === "Polygon" ? (
        <>
          <StandPlanPreview key={selectedFeature} projectId={projectId} standId={selectedFeature} description={description} />
          <div className={fieldCardClassName} onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
            <StandManagementActions
              actions={actionsForStand(actions, actionFeatureLinks, selectedFeature)}
              onOpenAction={(id) => {
                setRightSidebarOpen(true);
                setSelectedAction(id);
              }}
              onHoverAction={setHoverAction}
            />
          </div>
          <MapPlanLink
            standId={selectedFeature}
            readOnly
            className="template-body-small self-start rounded-[4px] bg-(--plan-accent) px-2.5 py-1.5 text-white hover:opacity-90"
          >
            View Stand Plan
          </MapPlanLink>
        </>
      ) : null}
    </div>
  );
}
