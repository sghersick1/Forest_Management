"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useMap } from "../state/map-context";

export function MapPlanLink({
  standId,
  readOnly,
  ariaLabel,
  className,
  children,
}: {
  standId: string | null;
  readOnly?: boolean;
  ariaLabel?: string;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { projectId, waitForFeatureWrites } = useMap();
  const query = new URLSearchParams();
  if (standId) query.set("stand", standId);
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
        // A newly drawn polygon or rename may still be queued for Supabase.
        void waitForFeatureWrites().then(() => router.push(href));
      }}
    >
      {children}
    </Link>
  );
}
