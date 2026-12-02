/*
 * Project map page.
 * Loads the saved camera and features, then renders the map tools.
 */

import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProjectActions } from "@/lib/actions/actions";
import { getActionFeatures } from "@/lib/actions/action-features";
import { getMap } from "@/lib/maps/maps";
import type { MapFeature } from "@/lib/maps/map-features";
import { getAccount } from "@/lib/auth/user-account";
import { canEditProject, getProject, getProjectRole } from "@/lib/projects/projects";
import { getActionResources } from "@/lib/resources/action-resources";
import { getMapResources } from "@/lib/resources/resources";
import { createClient } from "@/lib/supabase/server";
import { MapProvider } from "./state/map-context";
import { MapTopBar } from "./ui/map-top-bar";
import { MapStage } from "./ui/map-stage";
import { CommandSidebar } from "./ui/command-sidebar";
import { MapContextMenu } from "./ui/map-context-menu";
import { FeatureDetailsPanel } from "./ui/feature-details-panel";
import { DetailsSidebar } from "./ui/details-sidebar";
import { MapToolbar } from "./ui/map-toolbar";
import { MapToolKeys } from "./state/map-tool-keys";

// The map route, with a fallback while the project map loads.
export default function ProjectMapPage({
  params,
}: PageProps<"/projects/[projectId]/map">) {
  return (
    <Suspense fallback={<main className="min-h-0 min-w-0 flex-1 overflow-hidden" />}>
      <ProjectMap params={params} />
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
}: {
  params: PageProps<"/projects/[projectId]/map">["params"];
}) {
  await connection();
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isInteger(id)) {
    notFound();
  }

  const supabase = await createClient();
  const project = await getProject(id, supabase);
  if (!project) {
    notFound();
  }
  const map = await getMap(id, supabase);
  if (!map) {
    notFound();
  }
  const { data: claimsData } = await supabase.auth.getClaims();
  const currentUserId =
    typeof claimsData?.claims.sub === "string" ? claimsData.claims.sub : null;
  const [actions, actionFeatures, resources, actionResources, account, role] =
    await Promise.all([
      getProjectActions(id, supabase),
      getActionFeatures(id, supabase),
      getMapResources(id, currentUserId, supabase),
      getActionResources(id, supabase),
      getAccount(),
      getProjectRole(id, supabase),
    ]);

  return (
    <MapProvider
      key={projectId}
      projectId={id}
      canEdit={role !== null && canEditProject(role)}
      currentUserId={currentUserId}
      initialFeatures={sketchFeatures(map.features)}
      initialActions={actions}
      initialActionFeatures={actionFeatures}
      initialResources={resources}
      initialActionResources={actionResources}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MapTopBar title={project.title ?? "Untitled"} projectId={id} email={account?.email ?? ""} />
      <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <MapStage
          projectId={id}
          mapX={map.cameraX}
          mapY={map.cameraY}
          mapZoom={map.mapZoom}
        />
        <CommandSidebar />
        <DetailsSidebar />
        <FeatureDetailsPanel />
        <MapToolbar />
        <MapToolKeys />
        <MapContextMenu />
      </main>
      </div>
    </MapProvider>
  );
}
