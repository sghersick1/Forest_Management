"use client";

/*
 * Resource list and action links for one project.
 */

import { useCallback } from "react";
import {
  linksAfterAttach,
  linksAfterUnlink,
  type ActionResourceLink,
} from "@/app/lib/resources/action-resource-links";
import type { ProjectResource } from "@/app/lib/resources/resources";
import {
  createAndLinkProjectResource,
  linkProjectActionResource,
  renameProjectResource,
  unlinkProjectActionResource,
} from "@/app/lib/resources/update-resource";
import { useLatestState } from "../shared/use-latest-state";
import { useWriteQueue } from "../shared/write-queue";

export function useActionResources(
  projectId: number,
  initialResources: ProjectResource[],
  initialLinks: ActionResourceLink[],
  onSaveError?: (error: unknown) => void,
) {
  const [resources, readResources, commitResources] = useLatestState(initialResources);
  const [links, readLinks, commitLinks] = useLatestState(initialLinks);
  const queue = useWriteQueue(onSaveError);

  const attachResource = useCallback(
    (actionId: number, resourceId: number) => {
      commitLinks(linksAfterAttach(readLinks(), actionId, resourceId));
      void queue.enqueue(() => linkProjectActionResource(projectId, actionId, resourceId));
    },
    [projectId, readLinks, commitLinks, queue],
  );

  const unlinkResource = useCallback(
    (actionId: number, resourceId: number) => {
      commitLinks(linksAfterUnlink(readLinks(), actionId, resourceId));
      void queue.enqueue(() => unlinkProjectActionResource(projectId, actionId, resourceId));
    },
    [projectId, readLinks, commitLinks, queue],
  );

  // Creates the resource and attaches it in one server call. Throws when either step is refused.
  const createAndAttach = useCallback(
    async (
      actionId: number,
      input: { title: string; url: string; description?: string },
    ) => {
      const resource = await createAndLinkProjectResource(projectId, actionId, input);
      if (!readResources().some((item) => item.id === resource.id)) {
        commitResources([...readResources(), resource]);
      }
      commitLinks(linksAfterAttach(readLinks(), actionId, resource.id));
      return resource;
    },
    [projectId, readResources, commitResources, readLinks, commitLinks],
  );

  const replaceLinks = useCallback((actionId: number, resourceIds: number[]) => {
    const rest = readLinks().filter((link) => link.actionId !== actionId);
    commitLinks([
      ...rest,
      ...resourceIds.map((resourceId) => ({ actionId, resourceId })),
    ]);
  }, [readLinks, commitLinks]);

  const renameResource = useCallback(
    (resourceId: number, title: string) => {
      const next = title.trim();
      if (!next) return;
      const current = readResources().find((item) => item.id === resourceId);
      if (!current || current.title === next) return;
      commitResources(
        readResources().map((item) => (item.id === resourceId ? { ...item, title: next } : item)),
      );
      void queue.enqueue(() => renameProjectResource(resourceId, next));
    },
    [readResources, commitResources, queue],
  );

  const waitForWrites = useCallback(() => queue.idle(), [queue]);

  return {
    resources,
    links,
    attachResource,
    unlinkResource,
    createAndAttach,
    replaceLinks,
    renameResource,
    waitForWrites,
  };
}
