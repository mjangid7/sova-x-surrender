import type { LanguageModel } from "@surrender/ai";
import type { VerifyToken } from "../auth";
import type { AgentConfig } from "./agent";
import type { Envelope } from "../crypto";
import type { Sql } from "../db";
import type { Logger } from "../log";

export interface MeDeps {
  /** Connected as coach_service: core and private only, never shared. */
  sql: Sql;
  model: LanguageModel;
  envelope: Envelope;
  verify: VerifyToken;
  log: Logger;
  /** Coach messages a free member may send per day (Asia/Kolkata midnight reset). */
  dailyLimit: number;
  /** The higher limit when the member's couple has the couple plan. Defaults to dailyLimit. */
  planDailyLimit?: number;
  /** Coach agent limits. The harness runs in-process behind the AI gateway (PR E). */
  agent?: AgentConfig;
  now?: () => Date;
}
