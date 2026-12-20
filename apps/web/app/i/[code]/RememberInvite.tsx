"use client";

import { useEffect } from "react";

/** Remembers the invite so the partner's later sign-up is credited to it. */
export function RememberInvite({ code }: { code: string }) {
  useEffect(() => {
    void fetch(`/api/invites/${code}`, { method: "POST" }).catch(() => undefined);
  }, [code]);
  return null;
}
