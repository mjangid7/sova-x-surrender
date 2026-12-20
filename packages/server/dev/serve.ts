/**
 * Local development only: runs every server function on Node, the same handlers the Deno
 * entry points in supabase/functions use, and passes everything else (login, database API)
 * through to the local Supabase. The app points at this one address.
 *
 *   app ──► :54320 ──┬─ /functions/v1/<name>/…  → handler on Node (this file)
 *                    └─ anything else           → Supabase on :54321
 *
 * Started by scripts/dev.sh. Settings come from the environment, as in production.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import postgres from "postgres";
import {
  consoleLogger,
  createAccountHandler,
  createBillingHandler,
  createEnvelope,
  createJobsHandler,
  createMatchHandler,
  createMeHandler,
  createModel,
  createUsHandler,
  createVerificationWebhook,
  devVerification,
  expoPush,
  loadConfig,
  supabaseLoginRemover,
  supabaseVerifier,
} from "../src";

const PORT = Number(process.env.FUNCTIONS_PORT ?? 54320);
const UPSTREAM = process.env.SUPABASE_UPSTREAM ?? "http://127.0.0.1:54321";

const config = loadConfig((name) => process.env[name]);
const log = consoleLogger;
const verify = supabaseVerifier({ supabaseUrl: config.supabaseUrl, jwtSecret: config.jwtSecret });
const envelope = await createEnvelope(config.messageKeys);
const { model, batch } = createModel(config, log);
const connect = (url: string, max = 5) =>
  postgres(url, { prepare: false, max, onnotice: () => undefined });
const push = expoPush(config.expoAccessToken);
const serviceSql = connect(config.serviceDbUrl, 2);

const handlers: Record<string, (r: Request) => Promise<Response>> = {
  me: createMeHandler({
    sql: connect(config.coachDbUrl),
    model,
    envelope,
    verify,
    log,
    dailyLimit: config.coachDailyLimit,
    planDailyLimit: config.coachPlanDailyLimit,
    agent: {
      url: config.agentUrl,
      secret: config.agentSecret,
      dailyCalls: config.agentDailyCalls,
      cacheDays: config.agentCacheDays,
    },
  }),
  us: createUsHandler({
    sql: connect(config.mediatorDbUrl),
    model,
    envelope,
    verify,
    sendPush: push,
    log,
    siteUrl: config.siteUrl,
  }),
  match: createMatchHandler({
    sql: connect(config.matchDbUrl),
    model,
    envelope,
    verify,
    sendPush: push,
    log,
    provider: devVerification,
    enabled: config.matchEnabled,
    devVerification: config.environment === "local",
    environment: config.environment,
    siteUrl: config.siteUrl,
  }),
  jobs: createJobsHandler({
    sql: connect(config.coachDbUrl, 2),
    model,
    batch,
    envelope,
    sendPush: push,
    log,
    secret: config.jobSecret,
    matchEnabled: config.matchEnabled,
  }),
  account: createAccountHandler({
    sql: serviceSql,
    verify,
    removeLogin: supabaseLoginRemover(config.supabaseUrl, config.serviceRoleKey),
    log,
  }),
  billing: createBillingHandler({
    sql: serviceSql,
    secret: config.billingSecret,
    acceptSandbox: true,
    log,
  }),
  verification: createVerificationWebhook({
    sql: serviceSql,
    secret: config.verificationSecret ?? "",
    log,
  }),
};

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | null> {
  if (req.method === "GET" || req.method === "HEAD") return null;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return new Uint8Array(Buffer.concat(chunks));
}

async function send(res: ServerResponse, response: Response) {
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => {
    // Node sets these itself; passing them through breaks proxied bodies.
    if (!["content-encoding", "content-length", "transfer-encoding", "connection"].includes(k))
      headers[k] = v;
  });
  res.writeHead(response.status, headers);
  if (!response.body) return res.end();
  // Streamed coach replies are passed on as they arrive.
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    res.write(value);
  }
  res.end();
}

createServer((req, res) => {
  void (async () => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (typeof v === "string" && k !== "host") headers.set(k, v);
    const body = await readBody(req);
    const name = url.pathname.match(/^\/functions\/v1\/([a-z]+)/)?.[1];
    try {
      if (name) {
        const handler = handlers[name];
        if (!handler) return send(res, new Response('{"error":"not_found"}', { status: 404 }));
        const request = new Request(url, { method: req.method ?? "GET", headers, body });
        const started = Date.now();
        const response = await handler(request);
        // One line per function call, so it is easy to see what the app asked for.
        console.log(
          `[functions] ${req.method} ${url.pathname} ${response.status} ${Date.now() - started}ms`,
        );
        return await send(res, response);
      }
      const upstream = await fetch(`${UPSTREAM}${url.pathname}${url.search}`, {
        method: req.method ?? "GET",
        headers,
        body,
        redirect: "manual",
      });
      await send(res, upstream);
    } catch (error) {
      console.error("[functions]", error);
      if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
      res.end('{"error":"local_gateway_failed"}');
    }
  })();
}).listen(PORT, "0.0.0.0", () => {
  console.log(
    `[functions] me, us, match, jobs, account, billing, verification on :${PORT}; everything else → ${UPSTREAM}`,
  );
});
