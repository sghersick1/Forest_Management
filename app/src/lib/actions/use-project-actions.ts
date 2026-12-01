"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getActionFeatures } from "./action-features";
import { linksAfterToggle, type ActionFeatureLink } from "./action-feature-links";
import { getProjectActions, type ProjectAction } from "./actions";
import {
  createProjectAction,
  deleteProjectAction,
  describeProjectAction,
  linkProjectActionFeature,
  renameProjectAction,
  unlinkProjectActionFeature,
} from "./update-action";

type ProjectActions = { actions: ProjectAction[]; links: ActionFeatureLink[] };

export function useProjectActions(
  projectId: number,
  initialActions: ProjectAction[],
  initialLinks: ActionFeatureLink[],
  waitForFeatureWrites?: () => Promise<void>,
) {
  const [snapshot, setSnapshot] = useState<ProjectActions>({ actions: initialActions, links: initialLinks });
  const current = useRef(snapshot);
  const writes = useRef(Promise.resolve());
  const pendingWrites = useRef(0);
  const failedWrites = useRef(0);

  const publish = useCallback((next: ProjectActions) => {
    current.current = next;
    setSnapshot(next);
  }, []);

  const enqueue = useCallback(<T,>(write: () => Promise<T>) => {
    pendingWrites.current++;
    const result = writes.current.then(write).catch((error: unknown) => {
      failedWrites.current++;
      throw error;
    }).finally(() => { pendingWrites.current--; });
    writes.current = result.then(() => undefined, () => undefined);
    return result;
  }, []);

  const hasPendingWrites = useCallback(() => pendingWrites.current > 0, []);
  const waitForActionWrites = useCallback(async () => {
    const failures = failedWrites.current;
    while (pendingWrites.current) await writes.current;
    return failedWrites.current === failures;
  }, []);

  useEffect(() => {
    let active = true;
    let reading = false;

    async function refresh() {
      if (document.visibilityState !== "visible" || reading || pendingWrites.current) return;
      const version = writes.current;
      reading = true;
      try {
        const client = createClient();
        const [actions, links] = await Promise.all([
          getProjectActions(projectId, client),
          getActionFeatures(projectId, client),
        ]);
        if (active && version === writes.current) publish({ actions, links });
      } catch {
        // Keep the last successful snapshot. The next refresh retries.
      } finally {
        reading = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [projectId, publish]);

  const editAction = useCallback((
    id: number,
    field: "name" | "description",
    value: string,
  ) => enqueue(async () => {
    const action = current.current.actions.find((item) => item.id === id);
    if (!action || action[field] === value) return;
    const save = field === "name" ? renameProjectAction : describeProjectAction;
    await save(projectId, id, value);
    publish({
      ...current.current,
      actions: current.current.actions.map((item) =>
        item.id === id ? { ...item, [field]: value, editedAt: new Date().toISOString() } : item,
      ),
    });
  }), [enqueue, projectId, publish]);

  const renameAction = useCallback((id: number, name: string) => editAction(id, "name", name.trim()), [editAction]);
  const describeAction = useCallback((id: number, description: string) => editAction(id, "description", description), [editAction]);

  const setFeatureLinked = useCallback((actionId: number, featureId: string, linked?: boolean) => enqueue(async () => {
    const next = linksAfterToggle(current.current.links, actionId, featureId);
    if (linked !== undefined && linked !== next.linked) return;
    if (next.linked) await waitForFeatureWrites?.();
    const save = next.linked ? linkProjectActionFeature : unlinkProjectActionFeature;
    await save(projectId, actionId, featureId);
    publish({ ...current.current, links: next.links });
  }), [enqueue, projectId, publish, waitForFeatureWrites]);

  const createAction = useCallback(() => enqueue(async () => {
    const action = await createProjectAction(projectId);
    publish({ ...current.current, actions: [...current.current.actions, action] });
    return action.id;
  }), [enqueue, projectId, publish]);

  const deleteAction = useCallback((id: number) => enqueue(async () => {
    await deleteProjectAction(projectId, id);
    publish({
      actions: current.current.actions.filter((action) => action.id !== id),
      links: current.current.links.filter((link) => link.actionId !== id),
    });
  }), [enqueue, projectId, publish]);

  return { ...snapshot, renameAction, describeAction, setFeatureLinked, createAction, deleteAction, waitForActionWrites, hasPendingWrites };
}
