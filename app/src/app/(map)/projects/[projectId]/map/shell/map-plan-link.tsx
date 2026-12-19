"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useMap } from "../shared/map-context";

export function MapPlanLink({
  featureId,
  readOnly,
  ariaLabel,
  className,
  children,
}: {
  featureId: string | null;
  readOnly?: boolean;
  ariaLabel?: string;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { projectId, waitForFeatureWrites } = useMap();
  const query = new URLSearchParams();
  if (featureId) query.set("feature", featureId);
  if (readOnly) query.set("view", "read");
  const href = `/projects/${projectId}/plan${query.size ? `?${query}` : ""}`;

  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={ariaLabel}
      className={className}
      onNavigate={(event) => {
        event.preventDefault();
        // Wait for pending polygon changes before Plan loads its snapshot.
        void waitForFeatureWrites().then(() => router.push(href));
      }}
    >
      {children}
    </Link>
  );
}
