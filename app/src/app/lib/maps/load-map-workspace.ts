/*
 * One load for the map route and one for the plan route.
 * Both share the same core: the user, project, map, role, actions, and action links.
 * Each route adds only what its screen shows, and every read runs in the same parallel batch.
 * The map adds resources and the account. The plan adds feature documents and document sections.
 * The role comes from this load, so a route must not read it again.
 */

import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getActionFeatures } from "@/app/lib/actions/action-features";
import type { ActionFeatureLink } from "@/app/lib/actions/action-feature-links";
import { getProjectActions, type ProjectAction } from "@/app/lib/actions/actions";
import { getSessionAccount, type Account } from "@/app/lib/auth/user-account";
import { getFeatureDocuments } from "@/app/lib/maps/feature-documents";
import { getMap, type ProjectMap } from "@/app/lib/maps/maps";
import type { MapFeature } from "@/app/lib/maps/map-features";
import { getProjectDocumentSections, type ProjectDocumentSection } from "@/app/lib/projects/document-sections";
import { canEditProject, getProject, getProjectRole, type ProjectRecord, type ProjectRole } from "@/app/lib/projects/projects";
import { getActionResources } from "@/app/lib/resources/action-resources";
import type { ActionResourceLink } from "@/app/lib/resources/action-resource-links";
import { getMapResources, type ProjectResource } from "@/app/lib/resources/resources";
import { createClient } from "@/app/lib/supabase/server";

type WorkspaceCore = {
  projectId: number;
  project: ProjectRecord;
  map: ProjectMap;
  role: ProjectRole;
  canEdit: boolean;
  currentUserId: string;
  actions: ProjectAction[];
  actionFeatures: ActionFeatureLink[];
};

type MapExtras = {
  resources: ProjectResource[];
  actionResources: ActionResourceLink[];
  account: Account;
};

type PlanExtras = {
  documents: Record<string, unknown[]>;
  sections: ProjectDocumentSection[];
};

export type MapWorkspace = WorkspaceCore & MapExtras;
export type PlanWorkspace = WorkspaceCore & PlanExtras;

type ExtrasLoader<Extras> = (context: {
  projectId: number;
  supabase: SupabaseClient;
  session: { userId: string; account: Account };
}) => Promise<Extras>;

type WorkspaceResult<Extras> =
  | { status: "unauthenticated" }
  | { status: "missing" }
  | ({ status: "ready" } & WorkspaceCore & Extras);

const loadMapExtras: ExtrasLoader<MapExtras> = async ({ projectId, supabase, session }) => {
  const [resources, actionResources] = await Promise.all([
    getMapResources(projectId, session.userId, supabase),
    getActionResources(projectId, supabase),
  ]);
  return { resources, actionResources, account: session.account };
};

const loadPlanExtras: ExtrasLoader<PlanExtras> = async ({ projectId, supabase }) => {
  const [documents, sections] = await Promise.all([
    getFeatureDocuments(projectId, supabase),
    getProjectDocumentSections(projectId, supabase),
  ]);
  return { documents, sections };
};

async function loadWorkspace<Extras>(
  projectId: string,
  loadExtras: ExtrasLoader<Extras>,
): Promise<WorkspaceResult<Extras>> {
  await connection();
  const id = Number(projectId);
  if (!Number.isInteger(id) || id <= 0) return { status: "missing" };

  const supabase = await createClient();
  const session = await getSessionAccount(supabase);
  if (!session) return { status: "unauthenticated" };

  const [project, map, role, actions, actionFeatures, extras] = await Promise.all([
    getProject(id, supabase),
    getMap(id, supabase),
    getProjectRole(id, session.userId, supabase),
    getProjectActions(id, supabase),
    getActionFeatures(id, supabase),
    loadExtras({ projectId: id, supabase, session }),
  ]);

  if (!project || !map || !role) return { status: "missing" };

  return {
    status: "ready",
    projectId: id,
    project,
    map,
    role,
    canEdit: canEditProject(role),
    currentUserId: session.userId,
    actions,
    actionFeatures,
    ...extras,
  };
}

// Each request loads a route once, even when a layout and a page both ask.
const loadMapWorkspace = cache((projectId: string) => loadWorkspace(projectId, loadMapExtras));
const loadPlanWorkspace = cache((projectId: string) => loadWorkspace(projectId, loadPlanExtras));

function readyOrRedirect<Extras>(next: string, workspace: WorkspaceResult<Extras>) {
  if (workspace.status === "unauthenticated") {
    redirect(`/auth/login?next=${next}`);
  }
  if (workspace.status !== "ready") notFound();
  return workspace;
}

export async function requireMapWorkspace(projectId: string): Promise<MapWorkspace> {
  return readyOrRedirect(`/projects/${projectId}/map`, await loadMapWorkspace(projectId));
}

export async function requirePlanWorkspace(projectId: string): Promise<PlanWorkspace> {
  return readyOrRedirect(`/projects/${projectId}/plan`, await loadPlanWorkspace(projectId));
}

export function requestedFeature(
  features: MapFeature[],
  featureId: string | string[] | undefined,
): MapFeature | null {
  if (typeof featureId !== "string") return null;
  return features.find((feature) => feature.id === featureId) ?? null;
}
