"use client";

/*
 * Resource list and action links for one project.
 */

import { useCallback, useRef, useState } from "react";
import {
  linksAfterAttach,
  linksAfterUnlink,
  type ActionResourceLink,
} from "@/lib/resources/action-resource-links";
import type { ProjectResource } from "@/lib/resources/resources";
import {
  createAndLinkProjectResource,
  linkProjectActionResource,
  unlinkProjectActionResource,
} from "@/lib/resources/update-resource";

export function useActionResources(
  projectId: number,
  initialResources: ProjectResource[],
  initialLinks: ActionResourceLink[],
) {
  const [resources, setResources] = useState(initialResources);
  const [links, setLinks] = useState(initialLinks);
  const resourcesRef = useRef(resources);
  const linksRef = useRef(links);
  resourcesRef.current = resources;
  linksRef.current = links;
  const saveQueue = useRef(Promise.resolve());

  const attachResource = useCallback(
    (actionId: number, resourceId: number) => {
      const next = linksAfterAttach(linksRef.current, actionId, resourceId);
      linksRef.current = next;
      setLinks(next);
      enqueue(saveQueue, () => linkProjectActionResource(projectId, actionId, resourceId));
    },
    [projectId],
  );

  const unlinkResource = useCallback(
    (actionId: number, resourceId: number) => {
      const next = linksAfterUnlink(linksRef.current, actionId, resourceId);
      linksRef.current = next;
      setLinks(next);
      enqueue(saveQueue, () => unlinkProjectActionResource(projectId, actionId, resourceId));
    },
    [projectId],
  );

  const createAndAttach = useCallback(
    async (
      actionId: number,
      input: { title: string; url: string; description?: string },
    ) => {
      const resource = await createAndLinkProjectResource(projectId, actionId, input);
      if (!resourcesRef.current.some((item) => item.id === resource.id)) {
        const nextResources = [...resourcesRef.current, resource];
        resourcesRef.current = nextResources;
        setResources(nextResources);
      }
      const nextLinks = linksAfterAttach(linksRef.current, actionId, resource.id);
      linksRef.current = nextLinks;
      setLinks(nextLinks);
      return resource;
    },
    [projectId],
  );

  return {
    resources,
    links,
    attachResource,
    unlinkResource,
    createAndAttach,
  };
}

function enqueue(
  saveQueue: { current: Promise<void> },
  write: () => Promise<void>,
) {
  saveQueue.current = saveQueue.current
    .catch(() => undefined)
    .then(write)
    .catch((error: unknown) => {
      console.error(error);
    });
}
