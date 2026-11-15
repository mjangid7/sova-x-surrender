"use client";

import { useEffect } from "react";

/** Records one anonymous funnel event when the page first shows. */
const sent = new Set<string>();

export function Track({
  kind,
  variant,
}: {
  kind: "landing_view" | "quiz_start";
  variant?: string;
}) {
  useEffect(() => {
    // Effects run twice in development; one event per page load is enough.
    if (sent.has(kind)) return;
    sent.add(kind);
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, variant }),
    }).catch(() => undefined);
  }, [kind, variant]);
  return null;
}
