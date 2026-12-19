"use client";

/*
 * Action list for one project.
 * A finished rename or description writes that one action row.
 */

import { useCallback } from "react";
import type { ProjectAction } from "@/app/lib/actions/actions";
import type { ActionStatus } from "@/app/lib/actions/action-status";
import { deleteProjectAction, createProjectAction, describeProjectAction, renameProjectAction, statusProjectAction } from "@/app/lib/actions/update-action";
import { useLatestState } from "../shared/use-latest-state";
import { useWriteQueue } from "../shared/write-queue";

// Holds the action list and queues one row write after each finished change.
export function useMapActions(
  projectId: number,
  initialActions: ProjectAction[],
  onSaveError?: (error: unknown) => void,
) {
  const [actions, readActions, commitActions] = useLatestState(initialActions);
  const queue = useWriteQueue(onSaveError);

  // Renames one action and writes that name. A synced action stays locked.
  const renameAction = useCallback((id: number, name: string) => {
    const nextName = name.trim();
    if (nextName === "") return;
    const current = readActions().find((action) => action.id === id);
    if (!current || current.templateId !== null || current.name === nextName) return;
    commitActions(replaceAction(readActions(), id, { name: nextName }));
    void queue.enqueue(() => renameProjectAction(projectId, id, nextName));
  }, [projectId, readActions, commitActions, queue]);

  // Sets one action description and writes that text. Whitespace stays as typed.
  const describeAction = useCallback((id: number, description: string) => {
    const current = readActions().find((action) => action.id === id);
    if (!current || current.templateId !== null || current.description === description) return;
    commitActions(replaceAction(readActions(), id, { description }));
    void queue.enqueue(() => describeProjectAction(projectId, id, description));
  }, [projectId, readActions, commitActions, queue]);

  // Sets one action status and writes that value. Available to every member.
  const setStatusAction = useCallback((id: number, status: ActionStatus) => {
    const current = readActions().find((action) => action.id === id);
    if (!current || current.status === status) return;
    commitActions(replaceAction(readActions(), id, { status }));
    void queue.enqueue(() => statusProjectAction(projectId, id, status));
  }, [projectId, readActions, commitActions, queue]);

  const createAction = useCallback(async () => {
    const action = await createProjectAction(projectId);
    commitActions([...readActions(), action]);
    return action.id;
  }, [projectId, readActions, commitActions]);

  const deleteAction = useCallback(async (id: number) => {
    await queue.idle();
    await deleteProjectAction(projectId, id);
    commitActions(readActions().filter((action) => action.id !== id));
  }, [projectId, readActions, commitActions, queue]);

  const patchAction = useCallback((
    id: number,
    patch: Partial<Pick<ProjectAction, "name" | "description" | "templateId" | "editedAt">>,
  ) => {
    commitActions(readActions().map((action) => (action.id === id ? { ...action, ...patch } : action)));
  }, [readActions, commitActions]);

  const clearTemplate = useCallback((templateId: number) => {
    commitActions(readActions().map((action) => (
      action.templateId === templateId ? { ...action, templateId: null } : action
    )));
  }, [readActions, commitActions]);

  const waitForWrites = useCallback(() => queue.idle(), [queue]);

  return {
    actions,
    renameAction,
    describeAction,
    setStatusAction,
    createAction,
    deleteAction,
    patchAction,
    clearTemplate,
    waitForWrites,
  };
}

function replaceAction(
  actions: ProjectAction[],
  id: number,
  patch: Partial<Pick<ProjectAction, "name" | "description" | "status">>,
) {
  const editedAt = new Date().toISOString();
  return actions.map((action) => (action.id === id ? { ...action, ...patch, editedAt } : action));
}
