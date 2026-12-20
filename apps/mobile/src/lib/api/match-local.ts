import { expectationAreas, type ExpectationArea } from "@surrender/shared";
import type { KeyValueStore } from "../storage";
import type { MeApi } from "./types";
import type {
  FamilyLink,
  MatchApi,
  MatchConversation,
  MatchLine,
  MatchProfile,
  MatchResult,
  MatchStatus,
  ReportReason,
  Suggestion,
} from "./match-types";

/**
 * Match on this device only, for development with no Supabase project. The checks read
 * the member's own Me data; once everything else is done, two demo matches arrive and
 * the first one is interested back.
 */
interface LocalMatch {
  profile: MatchProfile | null;
  verified: boolean;
  member: boolean;
  suggestions: Suggestion[];
  conversations: MatchConversation[];
  blocked: string[];
}

const empty = (): LocalMatch => ({
  profile: null,
  verified: false,
  member: false,
  suggestions: [],
  conversations: [],
  blocked: [],
});

const id = () =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
const now = () => new Date().toISOString();

function ageOn(dob: string, at = new Date()): number {
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  let age = at.getUTCFullYear() - y;
  if (at.getUTCMonth() + 1 < m || (at.getUTCMonth() + 1 === m && at.getUTCDate() < d)) age -= 1;
  return age;
}

const DEMO: { firstName: string; age: number; about: string; interested: boolean }[] = [
  { firstName: "Asha (demo)", age: 29, about: "Teacher, weekend trekker.", interested: true },
  { firstName: "Kavya (demo)", age: 31, about: "Doctor. Loves long dinners.", interested: false },
];

export class LocalMatchApi implements MatchApi {
  readonly kind = "development" as const;
  private listeners = new Set<() => void>();

  constructor(
    private readonly storage: KeyValueStore,
    private readonly userId: string,
    private readonly me: MeApi,
  ) {}

  private get key() {
    return `surrender.dev-match.${this.userId}`;
  }
  private async load(): Promise<LocalMatch> {
    const raw = await this.storage.getItem(this.key);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<LocalMatch>) } : empty();
  }
  private async save(state: LocalMatch) {
    await this.storage.setItem(this.key, JSON.stringify(state));
    for (const listener of this.listeners) listener();
  }

  /** Development: switch Match membership on or off. */
  async setMembership(on: boolean) {
    const state = await this.load();
    await this.save({ ...state, member: on });
  }

  async getStatus(): Promise<MatchStatus> {
    const [state, profile, answers] = await Promise.all([
      this.load(),
      this.me.getProfile(),
      this.me.getExpectations(),
    ]);
    const checks = {
      age: profile ? ageOn(profile.date_of_birth) >= 24 : false,
      status: profile
        ? ["single", "separated", "divorced"].includes(profile.relationship_status)
        : false,
      expectations: answers.length >= 5,
      verified: state.verified,
      profile: !!state.profile,
      // In development every city is open.
      cityOpen: !!state.profile,
      notRestricted: true,
      membership: state.member,
    };
    const eligible = Object.values(checks).every(Boolean) && !!state.profile?.open;
    if (eligible && state.suggestions.length === 0)
      await this.suggest(
        state,
        answers.map((a) => a.area),
      );
    return {
      eligible,
      checks,
      verification: state.verified ? "verified" : null,
      profile: state.profile,
    };
  }

  private async suggest(state: LocalMatch, answered: ExpectationArea[]) {
    const areas = expectationAreas.filter((a) => answered.includes(a));
    const week = new Date().toISOString().slice(0, 10);
    state.suggestions = DEMO.map((d, i) => ({
      id: id(),
      week,
      fit: {
        score: 0.86 - i * 0.12,
        aligned: areas.slice(i === 0 ? 0 : 1, 4),
        differing: areas.slice(4, 6),
      },
      person: {
        firstName: d.firstName,
        age: d.age,
        relationshipStatus: "single",
        city: state.profile?.city ?? null,
        about: d.about,
        verified: true,
      },
      myResponse: null,
      mutual: false,
      conversationId: null,
    }));
    await this.save(state);
  }

  async saveProfile(input: Parameters<MatchApi["saveProfile"]>[0]): Promise<MatchResult<unknown>> {
    if (input.minAge > input.maxAge || input.minAge < 24) return { ok: false, error: "invalid" };
    const state = await this.load();
    state.profile = { ...input, city: input.city.trim().toLowerCase(), about: input.about ?? null };
    await this.save(state);
    return { ok: true, value: { saved: true } };
  }

  async startVerification() {
    return { ok: true as const, value: { url: "", development: true } };
  }

  async completeDevVerification(): Promise<MatchResult<unknown>> {
    const state = await this.load();
    await this.save({ ...state, verified: true });
    return { ok: true, value: { verified: true } };
  }

  async getSuggestions(): Promise<MatchResult<Suggestion[]>> {
    const status = await this.getStatus();
    if (!status.eligible) return { ok: false, error: "not_eligible" };
    const state = await this.load();
    return {
      ok: true,
      value: state.suggestions.filter((s) => !state.blocked.includes(s.id)),
    };
  }

  async respond(sid: string, response: "interested" | "pass") {
    const state = await this.load();
    const s = state.suggestions.find((x) => x.id === sid);
    if (!s) return { ok: false as const, error: "not_found" };
    s.myResponse = response;
    const demo = DEMO.find((d) => d.firstName === s.person.firstName);
    if (response === "interested" && demo?.interested && !s.conversationId) {
      s.mutual = true;
      const conversation: MatchConversation = {
        id: id(),
        status: "open",
        suggestion: null,
        iWantCouple: false,
        theyWantCouple: false,
        messages: [
          {
            id: id(),
            author: "guide",
            areas: (s.fit.differing.length ? s.fit.differing : s.fit.aligned).slice(0, 3),
            createdAt: now(),
          },
        ],
        familyLinks: [],
      };
      s.conversationId = conversation.id;
      state.conversations.push(conversation);
    }
    await this.save(state);
    return { ok: true as const, value: { conversationId: s.conversationId } };
  }

  async getConversation(cid: string): Promise<MatchConversation | null> {
    const state = await this.load();
    const c = state.conversations.find((x) => x.id === cid);
    if (!c) return null;
    return { ...c, suggestion: state.suggestions.find((s) => s.conversationId === cid) ?? null };
  }

  private async withConversation<T>(
    cid: string,
    change: (c: MatchConversation, state: LocalMatch) => T,
  ): Promise<T | null> {
    const state = await this.load();
    const c = state.conversations.find((x) => x.id === cid);
    if (!c) return null;
    const result = change(c, state);
    await this.save(state);
    return result;
  }

  async sendMessage(cid: string, message: string) {
    const text = message.trim();
    if (!text) return { ok: false as const, error: "invalid" };
    const sent = await this.withConversation(cid, (c) => {
      if (c.status !== "open") return false;
      const line: MatchLine = { id: id(), author: "me", text, createdAt: now() };
      c.messages.push(line, {
        id: id(),
        author: "them",
        text: "(Development mode: a demo reply.) That's a good question. Tell me more about how you see it?",
        createdAt: now(),
      });
      return true;
    });
    return sent ? { ok: true as const } : { ok: false as const, error: "conversation_closed" };
  }

  async becomeCouple(cid: string): Promise<MatchResult<{ waiting?: boolean; spaceId?: string }>> {
    const result = await this.withConversation(cid, (c) => {
      if (c.status !== "open") return null;
      c.iWantCouple = true;
      // The demo match waits, so the "waiting" state can be seen in development.
      return { waiting: true };
    });
    return result ? { ok: true, value: result } : { ok: false, error: "conversation_closed" };
  }

  async block(suggestionId: string): Promise<MatchResult<unknown>> {
    const state = await this.load();
    state.blocked.push(suggestionId);
    for (const c of state.conversations)
      if (state.suggestions.find((s) => s.id === suggestionId)?.conversationId === c.id)
        c.status = "closed";
    await this.save(state);
    return { ok: true, value: { done: true } };
  }

  report(suggestionId: string, _reason: ReportReason) {
    return this.block(suggestionId);
  }

  async requestFamilyLink(suggestionId: string): Promise<MatchResult<{ url: string }>> {
    const state = await this.load();
    const s = state.suggestions.find((x) => x.id === suggestionId);
    const c = state.conversations.find((x) => x.id === s?.conversationId);
    if (!c) return { ok: false, error: "no_conversation" };
    const link: FamilyLink = { id: id(), mine: true, state: "awaiting_consent", expiresAt: null };
    c.familyLinks.unshift(link);
    await this.save(state);
    return { ok: true, value: { url: `http://localhost:3000/f/dev-${link.id.replace(/-/g, "")}` } };
  }

  async consentFamilyLink(linkId: string, consent: boolean): Promise<MatchResult<unknown>> {
    const state = await this.load();
    const link = state.conversations.flatMap((c) => c.familyLinks).find((l) => l.id === linkId);
    if (!link || link.mine) return { ok: false, error: "not_found" };
    link.state = consent ? "shared" : "declined";
    link.expiresAt = consent ? new Date(Date.now() + 7 * 864e5).toISOString() : null;
    await this.save(state);
    return { ok: true, value: { consent } };
  }

  subscribe(onChange: () => void) {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }
}
