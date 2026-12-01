import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getActionFeatures } from "@/lib/actions/action-features";
import { getProjectActions } from "@/lib/actions/actions";
import { getMap } from "@/lib/maps/maps";
import { getProjectDocumentSections } from "@/lib/projects/project-document-sections";
import { getStandAccess, getStandDocuments } from "@/lib/maps/stand-documents";
import { getProject } from "@/lib/projects/projects";
import { createClient } from "@/lib/supabase/server";
import { PlanWorkspace } from "./plan-workspace";

export default function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ stand?: string; view?: string }>;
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
  searchParams: Promise<{ stand?: string; view?: string }>;
}) {
  await connection();
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const supabase = await createClient();
  const [project, map, access] = await Promise.all([
    getProject(id, supabase),
    getMap(id, supabase),
    getStandAccess(id, supabase),
  ]);
  if (!project || !map || !access) notFound();

  const [documents, actions, actionLinks, sections] = await Promise.all([
    getStandDocuments(id, supabase),
    getProjectActions(id, supabase),
    getActionFeatures(id, supabase),
    getProjectDocumentSections(id),
  ]);

  const query = await searchParams;
  const requestedStand = typeof query.stand === "string" ? query.stand : null;
  const selectedId = requestedStand && map.features.some((feature) => feature.id === requestedStand)
    ? requestedStand
    : null;

  const readOnly = query.view === "read";
  const canEdit = access.role === "owner" || access.role === "editor";

  return (
    <PlanWorkspace
      key={`${id}:${access.userId}:${readOnly}`}
      projectId={id}
      overviewFields={[
        { key: "title", label: "Property name", value: project.title },
        { key: "address", label: "Address", value: project.address },
        { key: "contact_name", label: "Contact", value: project.contactName },
        { key: "phone", label: "Phone", value: project.phone },
        { key: "email", label: "Email", value: project.email },
        { key: "company", label: "Company", value: project.company },
      ]}
      features={map.features}
      documents={documents}
      actions={actions}
      actionLinks={actionLinks}
      sections={sections}
      selectedId={selectedId}
      draftUserId={canEdit && !readOnly ? access.userId : undefined}
      showEditLink={canEdit && readOnly}
      readOnlyView={readOnly}
    />
  );
}
