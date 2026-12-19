import { Suspense } from "react";
import { requestedFeature, requirePlanWorkspace } from "@/app/lib/maps/load-map-workspace";
import { PlanWorkspace } from "./plan-workspace";

export default function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ feature?: string; view?: string }>;
}) {
  return (
    <Suspense fallback={<main className="min-h-0 min-w-0 flex-1 bg-surface-canvas" />}>
      <PlanLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PlanLoader({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ feature?: string; view?: string }>;
}) {
  const { projectId } = await params;
  const workspace = await requirePlanWorkspace(projectId);
  const query = await searchParams;
  const selectedFeature = requestedFeature(workspace.map.features, query.feature);
  const readOnly = query.view === "read";

  return (
    <PlanWorkspace
      key={`${workspace.projectId}:${workspace.currentUserId}:${readOnly}`}
      projectId={workspace.projectId}
      overviewFields={[
        { key: "title", label: "Property name", value: workspace.project.title },
        { key: "address", label: "Address", value: workspace.project.address },
        { key: "contact_name", label: "Contact", value: workspace.project.contactName },
        { key: "phone", label: "Phone", value: workspace.project.phone },
        { key: "email", label: "Email", value: workspace.project.email },
        { key: "company", label: "Company", value: workspace.project.company },
      ]}
      features={workspace.map.features}
      documents={workspace.documents}
      actions={workspace.actions}
      actionLinks={workspace.actionFeatures}
      sections={workspace.sections}
      selectedId={selectedFeature?.id ?? null}
      draftUserId={workspace.canEdit && !readOnly ? workspace.currentUserId : undefined}
      showEditLink={workspace.canEdit && readOnly}
      readOnlyView={readOnly}
    />
  );
}
