"use client";

/*
 * Feature links for one project.
 * A toggle updates the list, then inserts or deletes that one row.
 */

import { useCallback } from "react";
import {
  linksAfterToggle,
  type ActionFeatureLink,
} from "@/app/lib/actions/action-feature-links";
import {
  linkProjectActionFeature,
  unlinkProjectActionFeature,
} from "@/app/lib/actions/update-action";
import { useLatestState } from "../shared/use-latest-state";
import { useWriteQueue } from "../shared/write-queue";

// Holds the link list and queues one row write after each toggle.
export function useActionFeatures(
  projectId: number,
  initialLinks: ActionFeatureLink[],
  onSaveError?: (error: unknown) => void,
) {
  const [links, readLinks, commitLinks] = useLatestState(initialLinks);
  const queue = useWriteQueue(onSaveError);

  const toggleLinkedFeature = useCallback((actionId: number, featureId: string) => {
    const next = linksAfterToggle(readLinks(), actionId, featureId);
    commitLinks(next.links);
    void queue.enqueue(() =>
      next.linked
        ? linkProjectActionFeature(projectId, actionId, featureId)
        : unlinkProjectActionFeature(projectId, actionId, featureId),
    );
  }, [projectId, readLinks, commitLinks, queue]);

  // Wait for persistence before completing the new-action flow.
  const linkFeature = useCallback(async (actionId: number, featureId: string) => {
    await linkProjectActionFeature(projectId, actionId, featureId);
    if (readLinks().some((link) => link.actionId === actionId && link.featureId === featureId)) return;
    commitLinks([...readLinks(), { actionId, featureId }]);
  }, [projectId, readLinks, commitLinks]);

  return { links, toggleLinkedFeature, linkFeature };
}
