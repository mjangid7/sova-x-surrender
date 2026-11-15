import type { ExpectationArea } from "@surrender/shared";

export type MatchCheck =
  | "age"
  | "status"
  | "expectations"
  | "verified"
  | "profile"
  | "cityOpen"
  | "notRestricted"
  | "membership";

export interface MatchProfile {
  city: string;
  gender: "woman" | "man";
  seeking: "woman" | "man";
  minAge: number;
  maxAge: number;
  about: string | null;
  open: boolean;
}

export interface MatchStatus {
  eligible: boolean;
  checks: Record<MatchCheck, boolean>;
  verification: "pending" | "verified" | "failed" | null;
  profile: MatchProfile | null;
}

export interface Suggestion {
  id: string;
  week: string;
  /** Expectations come before anything else about the person. */
  fit: { score: number; aligned: ExpectationArea[]; differing: ExpectationArea[] };
  person: {
    firstName: string;
    age: number;
    relationshipStatus: string;
    city: string | null;
    about: string | null;
    verified: boolean;
  };
  myResponse: "interested" | "pass" | null;
  mutual: boolean;
  conversationId: string | null;
}

export type MatchLine =
  | { id: string; author: "guide"; areas: ExpectationArea[]; createdAt: string }
  | { id: string; author: "me" | "them"; text: string; createdAt: string };

export interface FamilyLink {
  id: string;
  mine: boolean;
  state: "awaiting_consent" | "shared" | "declined" | "expired";
  expiresAt: string | null;
}

export interface MatchConversation {
  id: string;
  status: "open" | "closed" | "coupled";
  suggestion: Suggestion | null;
  iWantCouple: boolean;
  theyWantCouple: boolean;
  messages: MatchLine[];
  familyLinks: FamilyLink[];
}

export type ReportReason = "disrespect" | "fake" | "harassment" | "married" | "underage" | "other";

/** Why a message was not delivered. */
export type MatchFlag = "not_delivered" | "self_harm" | "restricted" | "rephrase" | "holding";

export type MatchResult<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Match, through the `match` server function. Off unless EXPO_PUBLIC_MATCH_ENABLED is set
 * in the app and MATCH_ENABLED on the server.
 */
export interface MatchApi {
  readonly kind: "supabase" | "development";
  getStatus(): Promise<MatchStatus>;
  saveProfile(
    profile: Omit<MatchProfile, "about"> & { about?: string },
  ): Promise<MatchResult<unknown>>;
  startVerification(): Promise<MatchResult<{ url: string; development: boolean }>>;
  /** Development only: the provider is a stand-in that verifies on request. */
  completeDevVerification(): Promise<MatchResult<unknown>>;
  getSuggestions(): Promise<MatchResult<Suggestion[]>>;
  respond(
    id: string,
    response: "interested" | "pass",
  ): Promise<MatchResult<{ conversationId: string | null }>>;
  getConversation(id: string): Promise<MatchConversation | null>;
  sendMessage(
    id: string,
    message: string,
  ): Promise<{ ok: true } | { ok: false; flag?: MatchFlag; error?: string }>;
  becomeCouple(id: string): Promise<MatchResult<{ waiting?: boolean; spaceId?: string }>>;
  block(suggestionId: string): Promise<MatchResult<unknown>>;
  report(suggestionId: string, reason: ReportReason): Promise<MatchResult<unknown>>;
  requestFamilyLink(suggestionId: string): Promise<MatchResult<{ url: string }>>;
  consentFamilyLink(linkId: string, consent: boolean): Promise<MatchResult<unknown>>;
  /** Calls `onChange` whenever a suggestion or conversation of this member changes. */
  subscribe(onChange: () => void): () => void;
}
