"use client";

/*
 * Polygon list for one project map.
 * A new server id list replaces the stored list without writing it back.
 * A finished create, edit, or delete updates that one feature and queues its row.
 */

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { GeoJSONStoreFeatures } from "terra-draw";
import {
  deleteMapFeature,
  insertMapFeature,
  renameMapFeature,
  describeMapFeature,
  updateMapFeature,
} from "@/app/lib/maps/map-actions";
import {
  featureIdList,
  listAfter,
  replaceFromServer,
  savedFeature,
  type FeatureChange,
} from "./feature-list";
import { useWriteQueue } from "../shared/write-queue";

// Holds the polygon list and queues one row write after each finished change.
export function useMapFeatures(
  projectId: number,
  initialFeatures: GeoJSONStoreFeatures[],
  onSaveError?: (error: unknown) => void,
) {
  const [features, setStoredFeatures] = useState(initialFeatures);
  const [appliedIds, setAppliedIds] = useState(() => featureIdList(initialFeatures));
  const replacement = replaceFromServer(appliedIds, initialFeatures);
  if (replacement) {
    setAppliedIds(replacement.ids);
    setStoredFeatures(replacement.features);
  }
  // Queued writes read the list from this ref. applyChange writes it at once.
  // Sync it from state only on a server replacement (appliedIds change), never on each render,
  // or a stale rendered list could overwrite a newer one from applyChange.
  // The layout effect runs in the commit, so no applyChange can run between commit and sync.
  const featuresRef = useRef(features);
  useLayoutEffect(() => {
    featuresRef.current = initialFeatures;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedIds]);
  const queue = useWriteQueue(onSaveError);

  // Applies one feature change to state, then queues that same row.
  const applyChange = useCallback((change: FeatureChange) => {
    const next = listAfter(featuresRef.current, change);
    if (!next) return;
    featuresRef.current = next;
    setStoredFeatures(next);
    if (change.type === "delete") {
      void queue.enqueue(() => deleteMapFeature(projectId, change.id));
      return;
    }
    if (change.type === "rename") {
      void queue.enqueue(() => renameMapFeature(projectId, change.id, change.name));
      return;
    }
    if (change.type === "describe") {
      void queue.enqueue(() => describeMapFeature(projectId, change.id, change.description));
      return;
    }
    const stored = change.type === "insert"
      ? next[next.length - 1]
      : next.find((feature) => String(feature.id) === String(change.feature.id));
    const payload = stored ? savedFeature(stored) : null;
    if (!payload) {
      console.error("Skipped saving features. A finished polygon has no UUID.");
      return;
    }
    const write =
      change.type === "insert"
        ? () => insertMapFeature(projectId, payload)
        : () => updateMapFeature(projectId, payload);
    void queue.enqueue(write);
  }, [projectId, queue]);

  // Appends one finished polygon and inserts its row.
  const insertFeature = useCallback((feature: GeoJSONStoreFeatures) => {
    applyChange({ type: "insert", feature });
    return queue.idle();
  }, [applyChange, queue]);

  // Replaces one polygon and updates its row when the geometry changed.
  const updateFeature = useCallback((feature: GeoJSONStoreFeatures) => {
    applyChange({ type: "update", feature });
  }, [applyChange]);

  // Removes one polygon and deletes its row.
  const deleteFeature = useCallback((id: string) => {
    applyChange({ type: "delete", id });
  }, [applyChange]);

  // Renames one feature and writes that name.
  const renameFeature = useCallback((id: string, name: string) => {
    applyChange({ type: "rename", id, name });
  }, [applyChange]);

  // Sets one feature description and writes that text.
  const describeFeature = useCallback((id: string, description: string) => {
    applyChange({ type: "describe", id, description });
  }, [applyChange]);

  return { features, insertFeature, updateFeature, deleteFeature, renameFeature, describeFeature, waitForFeatureWrites: queue.idle };
}
