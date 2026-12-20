import type { LanguageModel } from "@sova/ai";
import type { VerifyToken } from "../auth";
import type { Envelope } from "../crypto";
import type { Sql } from "../db";
import type { SendPush } from "../push";
import type { AiBudgetConfig } from "../ai-budget";
import type { Logger } from "../log";

export interface UsDeps {
  /** Connected as mediator_service: core names and the shared schema, never private. */
  sql: Sql;
  model: LanguageModel;
  envelope: Envelope;
  verify: VerifyToken;
  sendPush: SendPush;
  log: Logger;
  /** The website, for invitation links: `${siteUrl}/u/<token>`. */
  siteUrl: string;
  /** AI gateway caps; defaults apply when unset. */
  aiBudget?: AiBudgetConfig;
  now?: () => Date;
}
