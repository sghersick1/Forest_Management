/*
 * Project map page.
 * Loads the saved camera and features, then renders the map tools.
 */

import { Suspense } from "react";
import type { MapFeature } from "@/app/lib/maps/map-features";
import { requestedFeature, requireMapWorkspace } from "@/app/lib/maps/load-map-workspace";
import { planMode } from "@/app/lib/flags";
import { MapProvider } from "./shared/map-context";
import { MapTopBar } from "./shell/map-top-bar";
import { MapStage } from "./shell/map-stage";
import { CommandSidebar } from "./features/command-sidebar";
import { MapContextMenu } from "./shell/map-context-menu";
import { FeatureDetailsPanel } from "./features/feature-details-panel";
import { DetailsSidebar } from "./actions/details-sidebar";
import { MapToolbar } from "./shell/map-toolbar";
import { MapToolKeys } from "./shell/map-tool-keys";

// The map route, with a fallback while the project map loads.
export default function ProjectMapPage({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]/map">) {
  return (
    <Suspense fallback={<main className="min-h-0 min-w-0 flex-1 overflow-hidden" />}>
      <ProjectMap params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// Turns saved polygon rows into TerraDraw features.
function sketchFeatures(features: MapFeature[]) {
  return features.map((feature) => ({
    type: "Feature" as const,
    id: feature.id,
    geometry: feature.geometry,
    properties: { mode: "polygon", name: feature.name, description: feature.description },
  }));
}

// Loads one project map or sends the request to not found.
async function ProjectMap({
  params,
  searchParams,
}: {
  params: PageProps<"/projects/[projectId]/map">["params"];
  searchParams: PageProps<"/projects/[projectId]/map">["searchParams"];
}) {
  const { projectId } = await params;
  const query = await searchParams;
  const workspace = await requireMapWorkspace(projectId);
  const selectedFeature = requestedFeature(workspace.map.features, query.feature);
  const showDocument = await planMode();
  const locate = query.locate === "1" && workspace.canEdit;

  return (
    <MapProvider
      key={projectId}
      projectId={workspace.projectId}
      canEdit={workspace.canEdit}
      currentUserId={workspace.currentUserId}
      initialFeatures={sketchFeatures(workspace.map.features)}
      initialActions={workspace.actions}
      initialActionFeatures={workspace.actionFeatures}
      initialResources={workspace.resources}
      initialActionResources={workspace.actionResources}
      initialSelectedFeature={selectedFeature?.id ?? null}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MapTopBar title={workspace.project.title ?? "Untitled"} projectId={workspace.projectId} email={workspace.account.email} showDocument={showDocument} />
      <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <MapStage
          projectId={workspace.projectId}
          mapX={workspace.map.cameraX}
          mapY={workspace.map.cameraY}
          mapZoom={workspace.map.mapZoom}
          focusFeature={selectedFeature?.geometry}
        />
        <CommandSidebar />
        <DetailsSidebar />
        <FeatureDetailsPanel />
        <MapToolbar startSearch={locate} />
        <MapToolKeys />
        <MapContextMenu />
      </main>
      </div>
    </MapProvider>
  );
}
