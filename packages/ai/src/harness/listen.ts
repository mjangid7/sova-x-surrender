/**
 * Where the coach agent server listens, and whether it may run without AGENT_SECRET.
 *
 * Without a secret anyone who can reach the port can spend the model budget, so an open
 * server only listens on this machine (127.0.0.1). To reach it from a phone on the same
 * network during development, set AGENT_HOST=0.0.0.0 and AGENT_ALLOW_OPEN=1 together.
 * With NODE_ENV=production the secret is always required.
 */
const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);

export function listenPlan(env: Record<string, string | undefined>): {
  host: string;
  secret: string | null;
} {
  const secret = env.AGENT_SECRET?.trim() || null;
  const host = env.AGENT_HOST?.trim() || (secret ? "0.0.0.0" : "127.0.0.1");
  if (secret) return { host, secret };
  if (env.NODE_ENV === "production")
    throw new Error("AGENT_SECRET is required when NODE_ENV is production");
  if (!LOOPBACK.has(host) && env.AGENT_ALLOW_OPEN !== "1")
    throw new Error(
      `AGENT_SECRET is required to listen on ${host}. Set it, or listen on 127.0.0.1, or set AGENT_ALLOW_OPEN=1 for a trusted local network`,
    );
  return { host, secret: null };
}
