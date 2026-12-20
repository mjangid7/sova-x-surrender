import type { ExpectationArea, ExpectationStance } from "@surrender/shared";

export type Who = "me" | "partner";
export type Turn = "me" | "partner" | "mediator" | null;
export type TopicStatus = "open" | "paused" | "agreed" | "closed";
export type AgreementStatus = "draft" | "active" | "needs_change" | "ended";

export interface TopicSummary {
  id: string;
  title: string;
  step: 1 | 2 | 3 | 4 | 5;
  status: TopicStatus;
  turn: Turn;
  openedByMe: boolean;
  suggestedFromArea: ExpectationArea | null;
  createdAt: string;
}

export interface TopicLine {
  id: string;
  author: Who | "mediator";
  text: string;
  createdAt: string;
}

export interface TopicData extends TopicSummary {
  agreementId: string | null;
  messages: TopicLine[];
}

export interface Agreement {
  id: string;
  topicId: string | null;
  title: string;
  body: string;
  status: AgreementStatus;
  reviewOn: string | null;
  acceptedByMe: boolean;
  acceptedByPartner: boolean;
  createdAt: string;
  /** A change one partner proposed while the agreement stays in force. */
  proposal: { title: string; body: string; reviewOn: string | null; byMe: boolean } | null;
  /** How each partner said it is going, in the current review round. */
  myReview: "working" | "needs_change" | null;
  partnerReview: "working" | "needs_change" | null;
}

export interface Appreciation {
  from: Who;
  body: string;
  day: string;
  createdAt: string;
}

export interface SpaceData {
  space: {
    id: string;
    partner: { name: string } | null;
    pendingInviteExpiresAt: string | null;
    plan: boolean;
    limits: {
      topicsThisMonth: number;
      topicsPerMonth: number | null;
      activeAgreements: number;
      activeAgreementsMax: number | null;
    };
    compare: { meAgreed: boolean; partnerAgreed: boolean };
  } | null;
  topics: TopicSummary[];
  agreements: Agreement[];
  appreciations: Appreciation[];
  /**
   * When there is no active space: the agreements both accepted and the notes of the last
   * space that closed, kept to read.
   */
  past?: { closedAt: string; agreements: Agreement[]; appreciations: Appreciation[] } | null;
}

export interface Invite {
  token: string;
  url: string;
  expiresAt: string;
}

export interface InvitePreview {
  inviterName: string | null;
  message: string | null;
  expiresAt: string;
  state: "valid" | "expired" | "used" | "closed";
}

export interface ComparisonRow {
  area: ExpectationArea;
  myStance: ExpectationStance;
  partnerStance: ExpectationStance;
  myNonNegotiable: boolean;
  partnerNonNegotiable: boolean;
  aligned: boolean;
}

export interface Comparison {
  meAgreed: boolean;
  partnerAgreed: boolean;
  areas: ComparisonRow[];
  suggestedTopics: ExpectationArea[];
}

export type WeeklyAnswers = { wentWell: string; adjust: string; tryNext: string };

export interface Weekly {
  week: string;
  scheduledFor: string | null;
  completedAt: string | null;
  agreementId: string | null;
  mine: WeeklyAnswers | null;
  partnerAnswered: boolean;
  partner: WeeklyAnswers | null;
}

/** What the writer sees when the safety check stops a shared message. */
export interface SharedFlag {
  kind: "ended" | "paused" | "restricted" | "rephrase" | "holding";
  text: string;
}

/** Why an action was refused. `plan` names the free limit that was reached. */
export interface UsError {
  error: string;
  limit?: "topics" | "agreements" | "weekly";
}

export type TurnResult =
  | {
      ok: true;
      topicId: string;
      step: number | null;
      turn: Turn;
      agreementId: string | null;
    }
  | { ok: false; flag: SharedFlag; topicId: string | null }
  | {
      ok: false;
      flag?: undefined;
      error: UsError;
      /** Set when the topic was saved before the mediator failed, so the couple can retry it. */
      topicId?: string | null;
    };

export type Result<T> = { ok: true; value: T } | { ok: false; error: UsError };

/**
 * The shared space, through the `us` server function. It knows nothing about either
 * partner's private data: there is no call here that could return it.
 */
export interface UsApi {
  readonly kind: "supabase" | "development";
  getSpace(): Promise<SpaceData>;
  createInvite(message?: string): Promise<Result<Invite>>;
  previewInvite(token: string): Promise<InvitePreview | null>;
  acceptInvite(token: string): Promise<Result<{ spaceId: string }>>;
  leaveSpace(): Promise<void>;
  getComparison(): Promise<Comparison>;
  setCompareConsent(agree: boolean): Promise<void>;
  openTopic(
    input: { title: string; message: string; area?: ExpectationArea },
    onDelta: (text: string) => void,
  ): Promise<TurnResult>;
  getTopic(id: string): Promise<TopicData | null>;
  sendTopicMessage(
    id: string,
    message: string,
    onDelta: (text: string) => void,
  ): Promise<TurnResult>;
  continueTopic(id: string, onDelta: (text: string) => void): Promise<TurnResult>;
  setTopicStatus(id: string, action: "resume" | "close"): Promise<void>;
  createAgreement(input: {
    title: string;
    body: string;
    reviewInDays: number;
    /** The mediated topic this agreement writes up, at step 4. */
    topicId?: string;
  }): Promise<Result<Agreement>>;
  agreementAction(
    id: string,
    action: "accept" | "decline" | "end",
  ): Promise<Result<{ status: AgreementStatus }>>;
  editAgreement(
    id: string,
    input: { title: string; body: string; reviewInDays: number },
  ): Promise<Result<unknown>>;
  reviewAgreement(id: string, outcome: "working" | "needs_change"): Promise<void>;
  sendAppreciation(
    body: string,
  ): Promise<{ ok: true } | { ok: false; flag?: SharedFlag; error?: UsError }>;
  getWeekly(): Promise<Result<Weekly>>;
  scheduleWeekly(at: Date): Promise<Result<unknown>>;
  answerWeekly(
    answers: WeeklyAnswers,
  ): Promise<{ ok: true } | { ok: false; flag?: SharedFlag; error?: UsError }>;
  completeWeekly(agreement?: {
    title: string;
    body: string;
    reviewInDays: number;
  }): Promise<Result<unknown>>;
  /** Calls `onChange` whenever anything in the space changes, on either phone. */
  subscribe(spaceId: string, onChange: () => void): () => void;
}
