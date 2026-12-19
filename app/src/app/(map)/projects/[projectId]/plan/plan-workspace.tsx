"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProjectAction } from "@/app/lib/actions/actions";
import type { MapFeature } from "@/app/lib/maps/map-features";
import { renameMapFeature } from "@/app/lib/maps/map-actions";
import { actionsForFeature, type ActionFeatureLink } from "@/app/lib/actions/action-feature-links";
import { useActionFeatures } from "../map/actions/use-action-features";
import { useMapActions } from "../map/actions/use-map-actions";
import {
  createProjectDocumentSection,
  updateProjectDocumentSection,
  type ProjectDocumentSection,
} from "@/app/lib/projects/project-document-sections";
import { updateProjectOverviewField, type ProjectOverviewFieldKey } from "@/app/lib/projects/update-project-overview";
import { FullProjectDocument } from "./full-project-document";
import { EditableProjectOverview, type OverviewField } from "./editable-project-overview";
import { ProjectDocumentSectionEditor } from "./project-document-section-editor";
import { ProjectActionEditor } from "./project-action-editor";

import { FeatureEditor } from "./feature-editor";
import { createPlanSaveQueue, type DocumentKey } from "./plan-save-queue";
import { createClient } from "@/app/lib/supabase/client";
import { SaveErrorNotice, useSaveError } from "@/app/components/save-error/save-error";
import "./plan-workspace.css";

export function PlanWorkspace({
  projectId,
  overviewFields,
  features,
  documents,
  actions,
  actionLinks,
  sections: initialSections,
  selectedId,
  draftUserId,
  showEditLink,
  readOnlyView,
}: {
  projectId: number;
  overviewFields: OverviewField[];
  features: MapFeature[];
  documents: Record<string, unknown[]>;
  actions: ProjectAction[];
  actionLinks: ActionFeatureLink[];
  sections: ProjectDocumentSection[];
  selectedId: string | null;
  draftUserId?: string;
  showEditLink: boolean;
  readOnlyView: boolean;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState(selectedId);
  const [activeSection, setActiveSection] = useState<"full" | "property" | "feature" | "actions" | "resources" | "section">(selectedId ? "feature" : "full");
  const [planFeatures, setPlanFeatures] = useState(features);
  const [sections, setSections] = useState(initialSections);
  const { saveFailed, reportSaveError, dismissSaveError } = useSaveError();
  const { actions: projectActions, renameAction, describeAction, createAction } = useMapActions(projectId, actions, reportSaveError);
  const { links, toggleLinkedFeature } = useActionFeatures(projectId, actionLinks, reportSaveError);
  const [propertyFields, setPropertyFields] = useState(overviewFields);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [addingAction, setAddingAction] = useState(false);
  const [actionCreateError, setActionCreateError] = useState(false);
  const [newActionId, setNewActionId] = useState<number | null>(null);
  const canEdit = Boolean(draftUserId);

  const [saveQueue] = useState(() => createPlanSaveQueue(
    async (key, content) => {
      const id = key.slice(key.indexOf(":") + 1);
      if (key.startsWith("section:")) {
        await updateProjectDocumentSection(projectId, id, { content });
        return;
      }
      const { error } = await createClient().from("feature_documents").upsert(
        { project_id: projectId, map_feature_id: id, content, edited_at: new Date().toISOString() },
        { onConflict: "project_id,map_feature_id" },
      );
      if (error) throw error;
    },
    Object.fromEntries([
      ...features.map((feature) => [`feature:${feature.id}`, documents[feature.id]]),
      ...initialSections.map((section) => [`section:${section.id}`, section.content]),
    ]),
    draftUserId ? `forest-plan:${draftUserId}:${projectId}` : undefined,
  ));
  const saveState = useSyncExternalStore(saveQueue.subscribe, saveQueue.getSnapshot, saveQueue.getServerSnapshot);

  useEffect(() => {
    saveQueue.restore();
    return () => saveQueue.disconnect();
  }, [saveQueue]);

  useEffect(() => {
    if (saveState.status === "saved") return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!saveQueue.hasPending()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveQueue, saveState.status]);
  const currentProjectTitle = propertyFields.find((field) => field.key === "title")?.value || "Untitled";
  const active = planFeatures.find((feature) => feature.id === activeId) ?? null;

  const renameFeature = async (id: string, name: string) => {
    const feature = planFeatures.find((item) => item.id === id);
    if (!feature || planFeatures.some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) {
      throw new Error("Feature names must be unique.");
    }
    setPlanFeatures((current) => current.map((item) => item.id === id ? { ...item, name } : item));
    try {
      await renameMapFeature(projectId, id, name);
    } catch (error) {
      setPlanFeatures((current) => current.map((item) => item.id === id && item.name === name ? { ...item, name: feature.name } : item));
      throw error;
    }
  };

  const projectHref = `/projects/${projectId}`;
  const mapHref = `${projectHref}/map${active ? `?feature=${encodeURIComponent(active.id)}` : ""}`;
  const planHref = (id: string | null, readOnly = readOnlyView) => {
    const search = new URLSearchParams();
    if (id) search.set("feature", id);
    if (readOnly) search.set("view", "read");
    return `${projectHref}/plan${search.size ? `?${search}` : ""}`;
  };

  const selectFeature = (id: string) => {
    setActiveId(id);
    setActiveSection("feature");
    window.history.replaceState(null, "", planHref(id));
  };

  const saveBeforeNavigation = (href: string) => (event: { preventDefault: () => void }) => {
    if (!saveQueue.hasPending()) return;
    event.preventDefault();
    void saveQueue.saveAll().then((planSaved) => {
      if (planSaved) router.push(href);
    });
  };

  const changeDocument = (key: DocumentKey, content: unknown[]) => {
    if (canEdit) saveQueue.stage(key, content);
  };
  const sectionWithDraft = (section: ProjectDocumentSection) => ({
    ...section,
    content: saveState.content[`section:${section.id}`] ?? section.content,
  });

  const saveOverviewField = async (key: ProjectOverviewFieldKey, value: string) => {
    const previous = propertyFields.find((field) => field.key === key)?.value ?? null;
    setPropertyFields((current) => current.map((field) => field.key === key ? { ...field, value } : field));
    try {
      await updateProjectOverviewField(projectId, key, value);
    } catch (error) {
      setPropertyFields((current) => current.map((field) => field.key === key && field.value === value ? { ...field, value: previous } : field));
      throw error;
    }
  };

  const addSection = async () => {
    if (addingSection) return;
    setAddingSection(true);
    setSectionError(false);
    try {
      const section = await createProjectDocumentSection(projectId);
      setSections((current) => [...current, section]);
      setSectionId(section.id);
      setActiveSection("section");
    } catch (error) {
      console.error(error);
      setSectionError(true);
    } finally {
      setAddingSection(false);
    }
  };

  const addAction = async () => {
    if (!canEdit || addingAction) return;
    setAddingAction(true);
    setActionCreateError(false);
    try {
      setNewActionId(await createAction());
    } catch {
      setActionCreateError(true);
    } finally {
      setAddingAction(false);
    }
  };

  const selectSection = (id: string) => {
    setSectionId(id);
    setActiveSection("section");
  };
  const activeResource = sections.find((section) => section.id === sectionId);

  const actionEditors = (
    <>
      {canEdit ? (
        <div className="mb-4">
          <button
            type="button"
            disabled={addingAction}
            onClick={() => void addAction()}
            className="template-body-small cursor-pointer rounded-[4px] bg-(--plan-control) px-3 py-1.5 text-text-primary hover:bg-(--plan-selected) disabled:opacity-50"
          >
            {addingAction ? "Adding action…" : "Add action"}
          </button>
          {actionCreateError ? <p role="alert" className="template-label-small mt-1 text-red-700">Could not create action. Please try again.</p> : null}
        </div>
      ) : null}
      {projectActions.length ? (
        <div className="flex flex-col gap-6">
          {projectActions.map((action) => (
            <ProjectActionEditor
              key={action.id}
              action={action}
              canEdit={canEdit}
              autoEdit={action.id === newActionId}
              onEditFocus={() => setNewActionId(null)}
              features={planFeatures}
              links={links}
              onLink={async (id, featureId) => toggleLinkedFeature(id, featureId)}
              onRename={async (id, name) => renameAction(id, name)}
              onDescribe={async (id, description) => describeAction(id, description)}
            />
          ))}
        </div>
      ) : <p className="template-body-medium text-text-secondary">No actions have been added.</p>}
    </>
  );

  const heading = activeSection === "feature" ? active?.name
    : activeSection === "property" ? "Property Overview"
    : activeSection === "actions" ? "Management Actions"
    : activeSection === "resources" ? "Resources"
    : activeSection === "section" ? activeResource?.title : "Full document";
  const crumbSection = activeSection === "feature" ? "Features" : activeSection === "section" ? "Resources" : "Management plan";

  return (
    <div className="plan-workspace relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <SaveErrorNotice failed={saveFailed} onDismiss={dismissSaveError} />
      <div className="flex min-h-0 min-w-0 flex-1 py-2 pr-1.5">
        <aside className="flex w-[min(34vw,232px)] shrink-0 flex-col overflow-y-auto px-2 py-4 sm:px-3">
          <nav aria-label="Plan navigation" className="flex flex-col gap-0.5">
            <h2 className="template-label-small px-2 pb-2 text-text-tertiary uppercase">Management plan</h2>
            <button type="button" onClick={() => setActiveSection("full")} aria-current={activeSection === "full" ? "page" : undefined} className={navClass(activeSection === "full", "mb-3")}>Full document</button>
            <button type="button" onClick={() => setActiveSection("property")} aria-current={activeSection === "property" ? "page" : undefined} className={navClass(activeSection === "property")}>
              Property Overview
            </button>
            <div className="template-label-small mt-3 mb-1 px-2 text-text-secondary">Features</div>
            {planFeatures.map((feature) => (
              <button
                key={feature.id}
                type="button"
                onClick={() => selectFeature(feature.id)}
                aria-current={activeSection === "feature" && feature.id === activeId ? "page" : undefined}
                className={navClass(activeSection === "feature" && feature.id === activeId, "flex items-center gap-2 pl-4")}
              >
                <span aria-hidden="true" className="size-2.5 shrink-0 bg-surface-header [mask-image:url(/icons/map/pentagon.svg)] [mask-size:contain] [mask-repeat:no-repeat]" />
                <span className="truncate">{feature.name}</span>
              </button>
            ))}
            {planFeatures.length === 0 ? <p className="template-body-small px-2 py-1 text-text-secondary">No features yet</p> : null}
            <button type="button" onClick={() => setActiveSection("actions")} aria-current={activeSection === "actions" ? "page" : undefined} className={navClass(activeSection === "actions", "mt-3")}>Management Actions</button>
            <button type="button" onClick={() => setActiveSection("resources")} aria-current={activeSection === "resources" ? "page" : undefined} className={navClass(activeSection === "resources")}>Resources</button>
            {sections.map((section) => (
              <button key={section.id} type="button" onClick={() => selectSection(section.id)} aria-current={activeSection === "section" && sectionId === section.id ? "page" : undefined} className={navClass(activeSection === "section" && sectionId === section.id, "truncate pl-5")}>
                {section.title}
              </button>
            ))}
            {canEdit ? (
              <button type="button" onClick={() => void addSection()} disabled={addingSection} className="template-body-small mt-1 rounded px-2 py-1.5 text-left text-text-secondary hover:bg-surface-translucent-placeholder-2 disabled:opacity-50">
                + Add section
              </button>
            ) : null}
            {sectionError ? <p role="alert" className="template-label-small px-2 text-red-700">Could not add section.</p> : null}
          </nav>
          <div className="mt-auto flex flex-col items-start gap-1 px-2 pt-4">
            {showEditLink ? (
              <Link href={planHref(activeId, false)} prefetch={false} className="template-body-small rounded-[4px] bg-(--plan-accent) px-2 py-1 text-white">Edit Plan</Link>
            ) : null}
            <p role="status" className={`template-label-small ${saveState.status === "error" && canEdit ? "text-red-700" : "text-text-tertiary"}`}>
              {!canEdit ? "Read-only" : saveStatusLabel[saveState.status]}
            </p>
            {canEdit && saveState.status !== "saved" ? (
              <button type="button" onClick={() => void saveQueue.saveAll()} className="template-body-small rounded px-2 py-1 text-text-primary hover:bg-(--plan-control)">
                {saveState.status === "error" ? "Retry save" : "Save now"}
              </button>
            ) : null}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[8px] border border-border-map bg-surface-canvas">
          <header className="flex h-9 shrink-0 items-center justify-between gap-3 border-b border-border-map px-4">
            <nav aria-label="Plan location" className="template-body-small flex min-w-0 items-center gap-2 text-text-secondary">
              <Link href={mapHref} onNavigate={saveBeforeNavigation(mapHref)} className="min-w-0 truncate hover:text-text-primary hover:underline">
                {currentProjectTitle}
              </Link>
              <span aria-hidden="true">&gt;</span>
              <span className="shrink-0">{crumbSection}</span>
              <span aria-hidden="true">&gt;</span>
              <span aria-current="page" className="min-w-0 truncate text-text-primary">{heading}</span>
            </nav>
            <Link
              href={mapHref}
              prefetch={false}
              onNavigate={saveBeforeNavigation(mapHref)}
              className="template-body-small flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-[100px] bg-border-selected px-3 text-white transition-colors duration-200 ease-in-out hover:bg-[color-mix(in_srgb,var(--border-selected)_85%,black)]"
            >
              Map
              <span aria-hidden="true" className="size-3 shrink-0 bg-current [mask-image:url(/icons/map/document.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]" />
            </Link>
          </header>
          {canEdit && !saveState.ready ? null : activeSection === "full" ? (
            <FullProjectDocument
              projectTitle={currentProjectTitle}
              overviewFields={propertyFields}
              features={planFeatures}
              documents={Object.fromEntries(planFeatures.map((feature) => [
                feature.id, saveState.content[`feature:${feature.id}`] ?? documents[feature.id],
              ]))}
              actions={projectActions}
              links={links}
              actionEditors={actionEditors}
              sections={sections.map(sectionWithDraft)}
              canEdit={canEdit}
              onSelectFeature={selectFeature}
              onContentChange={(id, content) => changeDocument(`feature:${id}`, content)}
              onSectionContentChange={(id, content) => changeDocument(`section:${id}`, content)}
              onSaveOverviewField={saveOverviewField}
            />
          ) : activeSection === "property" ? (
            <section aria-label="Property Overview" className="relative min-h-0 flex-1 overflow-y-auto px-2 sm:px-6">
              <div className="plan-sheet mx-auto w-full max-w-[860px] px-5 py-8 sm:px-10">
                <SectionHeading title="Property Overview" />
                <div className="mt-6">
                  <EditableProjectOverview fields={propertyFields} canEdit={canEdit} onSave={saveOverviewField} />
                </div>
              </div>
            </section>
          ) : activeSection === "actions" ? (
            <section aria-label="Management Actions" className="relative min-h-0 flex-1 overflow-y-auto px-2 sm:px-6">
              <div className="plan-sheet mx-auto w-full max-w-[860px] px-5 py-8 sm:px-10">
                <SectionHeading title="Management Actions" />
                <div className="mt-6">{actionEditors}</div>
              </div>
            </section>
          ) : activeSection === "resources" ? (
            <section aria-label="Resources" className="relative min-h-0 flex-1 overflow-y-auto px-2 sm:px-6">
              <div className="plan-sheet mx-auto w-full max-w-[860px] px-5 py-8 sm:px-10">
                <SectionHeading title="Resources" />
                {sections.length ? (
                  <ul className="mt-4">
                    {sections.map((section) => (
                      <li key={section.id}>
                        <button type="button" className={navClass(false)} onClick={() => selectSection(section.id)}>{section.title}</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="template-body-medium mt-4 text-text-secondary">No resources have been added.</p>}
              </div>
            </section>
          ) : activeSection === "section" && activeResource ? (
            <ProjectDocumentSectionEditor
              key={activeResource.id}
              projectId={projectId}
              section={sectionWithDraft(activeResource)}
              canEdit={canEdit}
              onRename={(title) => setSections((current) => current.map((section) => section.id === activeResource.id ? { ...section, title } : section))}
              onContentChange={(content) => changeDocument(`section:${activeResource.id}`, content)}
            />
          ) : active ? (
            <FeatureEditor
              key={active.id}
              feature={active}
              actions={actionsForFeature(projectActions, links, active.id)}
              initialContent={saveState.content[`feature:${active.id}`] ?? documents[active.id]}
              canEdit={canEdit}
              onRename={renameFeature}
              onContentChange={(id, content) => changeDocument(`feature:${id}`, content)}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-text-secondary">
              <p className="template-body-medium">Create a feature on the map to begin its plan.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const saveStatusLabel = {
  saved: "All changes saved",
  saving: "Saving…",
  error: "Could not save plan changes.",
  recovered: "Unsaved changes recovered from this tab.",
};

function navClass(current: boolean, extra = "") {
  return `template-body-small rounded px-2 py-1.5 text-left ${current ? "bg-surface-translucent-placeholder-2 text-text-primary" : "text-text-primary hover:bg-surface-translucent-placeholder-2"} ${extra}`;
}

function SectionHeading({ title }: { title: string }) {
  return <h1 className="template-title-large border-b border-border-map pb-3 text-text-primary">{title}</h1>;
}
