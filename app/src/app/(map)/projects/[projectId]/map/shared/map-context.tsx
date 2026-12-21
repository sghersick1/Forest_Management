"use client";

/*
 * Shared map state for the toolbar, sidebar, and sketch session.
 * Feature writes go through insert, update, and delete, one feature at a time.
 */

import { createContext, useContext, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { GeoJSONStoreFeatures } from "terra-draw";
import type { ProjectAction } from "@/app/lib/actions/actions";
import type { ActionStatus } from "@/app/lib/actions/action-status";
import { highlightedFeatureIds, linkedFeatureIds, type ActionFeatureLink } from "@/app/lib/actions/action-feature-links";
import type { ActionResourceLink } from "@/app/lib/resources/action-resource-links";
import type { ProjectResource } from "@/app/lib/resources/resources";
import { SaveErrorNotice, useSaveError } from "@/app/components/save-error/save-error";
import { keptHoverId, keptSelectedId, selectedForTool } from "../sketch/kinds/polygon/hit";
import { useActionFeatures } from "../actions/use-action-features";
import { useActionResources } from "../resources/use-action-resources";
import { useMapActions } from "../actions/use-map-actions";
import { useMapFeatures } from "../features/use-map-features";
import { ActionEditsProvider } from "../actions/action-edits";
import { FeatureEditsProvider } from "../features/feature-edits";

export type MapTool = "pointer" | "polygon" | "point";

export type MapMenu = { kind: "feature"; id: string; x: number; y: number } | { kind: "action"; id: number; x: number; y: number };

type MapContextValue = {
  projectId: number;
  map: MapLibreMap | null;
  setMap: (map: MapLibreMap | null) => void;
  waitForFeatureWrites: () => Promise<void>;
  contextMenu: MapMenu | null;
  setContextMenu: (menu: MapMenu | null) => void;
  leftSidebarOpen: boolean;
  setLeftSidebarOpen: (open: boolean) => void;
  parcelsVisible: boolean;
  setParcelsVisible: (visible: boolean) => void;
  rightSidebarOpen: boolean;
  setRightSidebarOpen: (open: boolean) => void;
  tool: MapTool;
  setTool: (tool: MapTool) => void;
  features: GeoJSONStoreFeatures[];
  insertFeature: (feature: GeoJSONStoreFeatures) => void;
  updateFeature: (feature: GeoJSONStoreFeatures) => void;
  deleteFeature: (id: string) => void;
  selectedFeature: string | null;
  setSelectedFeature: (id: string | null) => void;
  hoverFeature: string | null;
  setHoverFeature: (id: string | null) => void;
  hoverAction: number | null;
  setHoverAction: (id: number | null) => void;
  deleteAction: (id: number) => Promise<void>;
  actions: ProjectAction[];
  renameNewAction: number | null;
  setRenameNewAction: (id: number | null) => void;
  createAction: (featureId?: string) => Promise<number>;
  setStatusAction: (id: number, status: ActionStatus) => void;
  selectedAction: number | null;
  setSelectedAction: (id: number | null) => void;
  linking: boolean;
  setLinking: (linking: boolean) => void;
  actionFeatureLinks: ActionFeatureLink[];
  linkedFeatureIds: string[];
  highlightedFeatureIds: string[];
  toggleLinkedFeature: (featureId: string) => void;
  canEdit: boolean;
  reportSaveError: () => void;
  currentUserId: string | null;
  resources: ProjectResource[];
  actionResourceLinks: ActionResourceLink[];
  attachResource: (resourceId: number) => void;
  unlinkResource: (resourceId: number) => void;
  renameResource: (resourceId: number, title: string) => void;
  createAndAttachResource: (input: {
    title: string;
    url: string;
    description?: string;
  }) => Promise<ProjectResource>;
  waitForSidebarWrites: () => Promise<void>;
  commitSyncedAction: (
    actionId: number,
    patch: {
      name: string;
      description: string;
      templateId: number | null;
      editedAt: string;
      resourceIds?: number[];
    },
  ) => void;
  clearTemplate: (templateId: number) => void;
};

const MapContext = createContext<MapContextValue | null>(null);

// Provides the tool, panel, feature list, selection, and hover to the map.
export function MapProvider({
  projectId,
  canEdit,
  currentUserId = null,
  initialFeatures = [],
  initialActions = [],
  initialActionFeatures = [],
  initialResources = [],
  initialActionResources = [],
  initialSelectedFeature = null,
  children,
}: {
  projectId: number;
  canEdit: boolean;
  currentUserId?: string | null;
  initialFeatures?: GeoJSONStoreFeatures[];
  initialActions?: ProjectAction[];
  initialActionFeatures?: ActionFeatureLink[];
  initialResources?: ProjectResource[];
  initialActionResources?: ActionResourceLink[];
  initialSelectedFeature?: string | null;
  children: React.ReactNode;
}) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [contextMenu, setContextMenuState] = useState<MapMenu | null>(null);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [parcelsVisible, setParcelsVisible] = useState(false);
  const [renameNewAction, setRenameNewAction] = useState<number | null>(null);
  const [rightSidebarOpen, setRightSidebarOpenState] = useState(true);
  const [tool, setToolState] = useState<MapTool>("pointer");
  const [linkingState, setLinkingState] = useState(false);
  const [storedSelectedFeature, setSelectedFeatureState] = useState<string | null>(initialSelectedFeature);
  const [storedHoverFeature, setHoverFeature] = useState<string | null>(null);
  const [storedHoverAction, setHoverAction] = useState<number | null>(null);
  const [storedSelectedAction, setSelectedActionState] = useState<number | null>(null);
  const renameNewFeatureRef = useRef<(id: string | null) => void>(() => {});
  const { saveFailed, reportSaveError, dismissSaveError } = useSaveError();
  const {
    actions,
    renameAction,
    describeAction,
    setStatusAction,
    createAction: insertAction,
    deleteAction,
    patchAction,
    clearTemplate,
    waitForWrites: waitForActionWrites,
  } = useMapActions(projectId, initialActions, reportSaveError);
  const { links, toggleLinkedFeature: toggleActionFeature, linkFeature } = useActionFeatures(
    projectId,
    initialActionFeatures,
    reportSaveError,
  );
  const {
    resources,
    links: actionResourceLinks,
    attachResource: attachActionResource,
    unlinkResource: unlinkActionResource,
    renameResource: renameActionResource,
    createAndAttach,
    replaceLinks,
    waitForWrites: waitForResourceWrites,
  } = useActionResources(projectId, initialResources, initialActionResources, reportSaveError);
  const { features, insertFeature: storeFeature, updateFeature, deleteFeature, renameFeature, describeFeature, waitForFeatureWrites } = useMapFeatures(
    projectId,
    initialFeatures,
    reportSaveError,
  );

  // Selection and hover follow the lists. A deleted feature or action drops out here, with no state write.
  const featureIds = features.map((feature) => String(feature.id));
  const selectedFeature = keptSelectedId(storedSelectedFeature, featureIds);
  const hoverFeature = keptHoverId(storedHoverFeature, selectedFeature, featureIds);
  const hasAction = (id: number | null) => id !== null && actions.some((action) => action.id === id);
  const selectedAction = hasAction(storedSelectedAction) ? storedSelectedAction : null;
  const hoverAction = hasAction(storedHoverAction) ? storedHoverAction : null;
  const linking = linkingState && selectedAction !== null;

  const setContextMenu = (menu: MapMenu | null) => {
    if (!canEdit && menu !== null) return;
    setContextMenuState(menu);
  };

  // Finish drawing by opening the new feature for naming.
  const insertFeature = async (feature: GeoJSONStoreFeatures) => {
    if (!canEdit) return;
    const id = String(feature.id);
    if (features.some((item) => String(item.id) === id)) return;
    const linkingAction = linking ? selectedAction : null;
    const saved = storeFeature(feature);
    setToolState("pointer");
    if (linkingAction === null) setLinkingState(false);
    setSelectedFeatureState(id);
    renameNewFeatureRef.current(id);
    if (linkingAction !== null) {
      try {
        await saved;
        toggleActionFeature(linkingAction, id);
      } catch (error) { console.error(error); }
    }
  };

  const createAction = async (featureId?: string) => {
    if (!canEdit) throw new Error("You cannot edit this project.");
    const featureToLink = featureId ?? selectedFeature;
    const id = await insertAction();
    if (featureToLink !== null) await linkFeature(id, featureToLink);
    setSelectedActionState(id);
    setRenameNewAction(id);
    setRightSidebarOpenState(true);
    setLinkingState(false);
    return id;
  };

  const featureLinks = linkedFeatureIds(links, selectedAction, featureIds);
  const activeHoverFeature = contextMenu?.kind === "feature" ? contextMenu.id : hoverFeature;
  const activeHoverAction = contextMenu?.kind === "action" ? contextMenu.id : hoverAction;
  // Only preview hovered actions while the list is open.
  const highlightedLinks = highlightedFeatureIds(links, selectedAction, activeHoverAction, featureIds);

  // Hiding Actions also clears action selection and map highlights.
  const setRightSidebarOpen = (open: boolean) => {
    setRightSidebarOpenState(open);
    if (!open) {
      setSelectedActionState(null);
      setHoverAction(null);
      setLinkingState(false);
    }
  };

  // Any feature selection reveals its details, including reselecting the same feature.
  const setSelectedFeature = (id: string | null) => {
    setSelectedFeatureState(id);
  };

  // Changes the tool and clears the selection unless the tool is the pointer.
  const setTool = (next: MapTool) => {
    if (!canEdit && next !== "pointer") return;
    setToolState(next);
    const nextSelected = selectedForTool(next, selectedFeature);
    if (nextSelected !== selectedFeature) setSelectedFeature(nextSelected);
  };

  // Selects an action and leaves link mode.
  const setSelectedAction = (id: number | null) => {
    setSelectedActionState(id);
    setLinkingState(false);
    setHoverAction(null);
  };

  // Turns link mode on for the selected action. Clears the feature selection first.
  const setLinking = (next: boolean) => {
    if (!canEdit) return;
    if (next && selectedAction === null) return;
    if (next) {
      setSelectedFeature(null);
      setToolState("pointer");
    }
    setLinkingState(next);
  };

  // Links or unlinks one feature on the selected action.
  const toggleLinkedFeature = (featureId: string) => {
    if (!canEdit || selectedAction === null) return;
    toggleActionFeature(selectedAction, featureId);
  };

  const selectedActionRecord = selectedAction === null
    ? null
    : actions.find((action) => action.id === selectedAction) ?? null;
  const selectedActionSynced = selectedActionRecord?.templateId != null;

  const attachResource = (resourceId: number) => {
    if (!canEdit || selectedAction === null || selectedActionSynced) return;
    attachActionResource(selectedAction, resourceId);
  };

  const unlinkResource = (resourceId: number) => {
    if (!canEdit || selectedAction === null || selectedActionSynced) return;
    unlinkActionResource(selectedAction, resourceId);
  };

  const renameResource = (resourceId: number, title: string) => {
    if (!canEdit || selectedActionSynced) return;
    renameActionResource(resourceId, title);
  };

  const createAndAttachResource = async (input: {
    title: string;
    url: string;
    description?: string;
  }) => {
    if (!canEdit || selectedAction === null || selectedActionSynced) {
      throw new Error("You cannot edit this project.");
    }
    return createAndAttach(selectedAction, input);
  };

  const waitForSidebarWrites = async () => {
    await Promise.all([waitForActionWrites(), waitForResourceWrites()]);
  };

  const commitSyncedAction = (
    actionId: number,
    patch: {
      name: string;
      description: string;
      templateId: number | null;
      editedAt: string;
      resourceIds?: number[];
    },
  ) => {
    patchAction(actionId, {
      name: patch.name,
      description: patch.description,
      templateId: patch.templateId,
      editedAt: patch.editedAt,
    });
    if (patch.resourceIds !== undefined) replaceLinks(actionId, patch.resourceIds);
  };

  return (
    <MapContext.Provider
      value={{
        projectId,
        map,
        setMap,
        waitForFeatureWrites,
        contextMenu,
        setContextMenu,
        leftSidebarOpen,
        setLeftSidebarOpen,
        parcelsVisible,
        setParcelsVisible,
        rightSidebarOpen,
        setRightSidebarOpen,
        tool,
        setTool,
        features,
        insertFeature,
        updateFeature: (feature) => { if (canEdit) updateFeature(feature); },
        deleteFeature: (id) => { if (canEdit) deleteFeature(id); },
        selectedFeature,
        setSelectedFeature,
        hoverFeature: activeHoverFeature,
        setHoverFeature,
        hoverAction: activeHoverAction,
        setHoverAction,
        deleteAction: async (id) => { if (canEdit) await deleteAction(id); },
        actions,
        createAction,
        renameNewAction,
        setRenameNewAction,
        setStatusAction,
        selectedAction,
        setSelectedAction,
        linking,
        setLinking,
        actionFeatureLinks: links,
        linkedFeatureIds: featureLinks,
        highlightedFeatureIds: highlightedLinks,
        toggleLinkedFeature,
        canEdit,
        reportSaveError,
        currentUserId,
        resources,
        actionResourceLinks,
        attachResource,
        unlinkResource,
        renameResource,
        createAndAttachResource,
        waitForSidebarWrites,
        commitSyncedAction,
        clearTemplate,
      }}
    >
      <FeatureEditsProvider
        renameFeature={(id, name) => { if (canEdit) renameFeature(id, name); }}
        describeFeature={(id, description) => { if (canEdit) describeFeature(id, description); }}
        renameNewFeatureRef={renameNewFeatureRef}
      >
        <ActionEditsProvider
          renameAction={(id, name) => { if (canEdit) renameAction(id, name); }}
          describeAction={(id, description) => { if (canEdit) describeAction(id, description); }}
        >
          {children}
          <SaveErrorNotice failed={saveFailed} onDismiss={dismissSaveError} />
        </ActionEditsProvider>
      </FeatureEditsProvider>
    </MapContext.Provider>
  );
}

// The map context. Throws when used outside MapProvider.
export function useMap() {
  const value = useContext(MapContext);
  if (!value) {
    throw new Error("useMap must be used within MapProvider");
  }
  return value;
}
