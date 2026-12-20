import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Keeps the app's on-device state (the preview store: rituals, goals, check-ups, growth
 * notes, gender and situation…) in step with the member's encrypted copy on the server
 * (`/me/state`), so it follows them to a new phone.
 *
 * The rule is simple because there is one person behind every document: the server copy
 * wins unless this phone has changes it hasn't sent yet, in which case this phone's copy
 * wins on top of the server's. Saves name the version they started from, so a stale phone
 * can never silently overwrite a newer one; it merges and saves again instead.
 */
export type Doc = Record<string, unknown>;

export interface SyncMeta {
  /** The member this phone last synced for. */
  member: string | null;
  /** The server version this phone's copy is based on; 0 before the first sync. */
  version: number;
  /** True while this phone has changes the server doesn't have. */
  dirty: boolean;
}

export const emptyMeta: SyncMeta = { member: null, version: 0, dirty: false };

export interface ServerCopy {
  version: number;
  data: Doc | null;
}

export type Plan =
  /** Nothing to do. */
  | { kind: "none" }
  /** Take the server's copy. */
  | { kind: "adopt"; data: Doc; version: number }
  /** Send this copy, starting from `baseVersion`. */
  | { kind: "push"; data: Doc; baseVersion: number };

/** What to do after reading the server's copy. Pure, so it is easy to test. */
export function reconcile(local: Doc, meta: SyncMeta, member: string, server: ServerCopy): Plan {
  // Another member used this phone before: their data must never reach this account.
  const mine = meta.member === member;
  if (!server.data)
    return mine || meta.member === null
      ? { kind: "push", data: local, baseVersion: 0 }
      : { kind: "adopt", data: {}, version: 0 };
  if (!mine) return { kind: "adopt", data: server.data, version: server.version };
  if (meta.dirty)
    return { kind: "push", data: { ...server.data, ...local }, baseVersion: server.version };
  if (server.version !== meta.version)
    return { kind: "adopt", data: server.data, version: server.version };
  return { kind: "none" };
}

export class Conflict extends Error {
  constructor(readonly current: ServerCopy | null) {
    super("conflict");
  }
}

/** The `/me/state` endpoints. */
export class RemoteState {
  private readonly endpoint: string;

  constructor(
    private readonly client: SupabaseClient,
    supabaseUrl: string,
  ) {
    this.endpoint = `${supabaseUrl}/functions/v1/me/state`;
  }

  private async headers() {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new Error("signed_out");
    return {
      authorization: `Bearer ${data.session.access_token}`,
      "content-type": "application/json",
    };
  }

  async get(): Promise<ServerCopy> {
    const res = await fetch(this.endpoint, { headers: await this.headers() });
    if (!res.ok) throw new Error(`state ${res.status}`);
    return (await res.json()) as ServerCopy;
  }

  /** Returns the new version, or throws Conflict with the server's newer copy. */
  async put(data: Doc, baseVersion: number): Promise<number> {
    const res = await fetch(this.endpoint, {
      method: "PUT",
      headers: await this.headers(),
      body: JSON.stringify({ baseVersion, data }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      version?: number;
      current?: ServerCopy | null;
    };
    if (res.status === 409) throw new Conflict(body.current ?? null);
    if (!res.ok || typeof body.version !== "number") throw new Error(`state ${res.status}`);
    return body.version;
  }
}

/**
 * Sends `data`, and on a conflict merges this phone's copy over the newer one and tries
 * once more. Returns the saved version and the document that was saved.
 */
export async function pushWithRetry(
  remote: Pick<RemoteState, "put">,
  data: Doc,
  baseVersion: number,
): Promise<{ version: number; data: Doc }> {
  try {
    return { version: await remote.put(data, baseVersion), data };
  } catch (error) {
    if (!(error instanceof Conflict)) throw error;
    const merged = { ...(error.current?.data ?? {}), ...data };
    return { version: await remote.put(merged, error.current?.version ?? 0), data: merged };
  }
}
