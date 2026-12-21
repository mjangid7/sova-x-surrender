import { bearer, isFresh } from "../auth";
import { corsHeaders, errors, json, routePath } from "../http";
import { postCheckin, listCheckins } from "./checkins";
import { deleteThread, getThread, listThreads, postCoachMessage } from "./coach";
import type { MeDeps } from "./deps";
import { exportData } from "./export";
import { agentTask } from "./agent";
import { getState, putState } from "./state";
import { deleteMemory, listMemory, listSafetyNotes, markSafetyNoteSeen } from "./privacy";
import { changeConsent, getConsent } from "./consent";
import { listLessonProgress, listReflections, putLessonProgress } from "./lessons";
import { getEntitlements } from "./entitlements";

export type { MeDeps } from "./deps";
export type { AgentConfig, AgentMember } from "./agent";
export { cacheKey, ageOn } from "./agent";
export { personalFrom, MAX_STATE_BYTES } from "./state";

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";

async function body(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * The `me` server function: everything private to one member. It connects as
 * coach_service, which has no rights on the shared schema.
 */
export function createMeHandler(deps: MeDeps): (request: Request) => Promise<Response> {
  const now = deps.now ?? (() => new Date());
  return async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    const token = bearer(request);
    const session = token ? await deps.verify(token) : null;
    if (!session) return errors.unauthorised();
    const member = session.memberId;
    const url = new URL(request.url);
    const path = routePath(url, "me");
    const route = `${request.method} ${path}`;
    let match: RegExpMatchArray | null;

    try {
      if (route === "POST /coach") return await postCoachMessage(deps, member, await body(request));
      if (route === "GET /coach/threads") return await listThreads(deps, member);
      if ((match = route.match(new RegExp(`^GET /coach/threads/${UUID}$`))))
        return await getThread(deps, member, match[1] as string);
      if ((match = route.match(new RegExp(`^DELETE /coach/threads/${UUID}$`))))
        return await deleteThread(deps, member, match[1] as string);
      if (route === "POST /checkins") return await postCheckin(deps, member, await body(request));
      if (route === "GET /checkins") return await listCheckins(deps, member, url);
      if (route === "GET /lessons/progress") return await listLessonProgress(deps, member);
      if ((match = route.match(new RegExp(`^PUT /lessons/${UUID}/progress$`))))
        return await putLessonProgress(deps, member, match[1] as string, await body(request));
      if (route === "GET /state") return await getState(deps, member);
      if (route === "PUT /state") return await putState(deps, member, await body(request));
      if ((match = route.match(/^POST \/agent\/(reply|questions|story)$/)))
        return await agentTask(deps, member, match[1] as string, await body(request));
      if (route === "GET /entitlements")
        return await getEntitlements(
          { sql: deps.sql, dailyLimit: deps.dailyLimit, planDailyLimit: deps.planDailyLimit },
          member,
        );
      if (route === "GET /consent") return await getConsent(deps, member);
      if ((match = route.match(/^POST \/consent\/([a-z_]+)\/(grant|revoke)$/)))
        return await changeConsent(
          deps,
          member,
          match[1] as string,
          match[2] === "grant",
          await body(request),
        );
      if (route === "GET /memory") return await listMemory(deps, member);
      if ((match = route.match(new RegExp(`^DELETE /memory/${UUID}$`))))
        return await deleteMemory(deps, member, match[1] as string);
      if (route === "GET /safety-notes") return await listSafetyNotes(deps, member);
      if ((match = route.match(new RegExp(`^POST /safety-notes/${UUID}/seen$`))))
        return await markSafetyNoteSeen(deps, member, match[1] as string);
      if (route === "GET /reflections") return await listReflections(deps, member);
      if (route === "GET /export") {
        if (!isFresh(session, now())) return json({ error: "login_again" }, 403);
        return await exportData(deps, member);
      }
      return errors.notFound();
    } catch (error) {
      deps.log(
        "me_error",
        {
          route: route.replace(new RegExp(UUID, "g"), ":id"),
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
      return json({ error: "server_error" }, 500);
    }
  };
}
