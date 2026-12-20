import type { KeyValueStore } from "../storage";
import type {
  Agreement,
  AgreementStatus,
  Appreciation,
  Comparison,
  Result,
  SpaceData,
  TopicData,
  TopicLine,
  TopicSummary,
  TurnResult,
  UsApi,
  Weekly,
  WeeklyAnswers,
} from "./us-types";

/**
 * The shared space on this device only, for development with no Supabase project. A demo
 * partner joins as soon as an invitation is made and answers when it is their turn, and a
 * scripted mediator follows the same five steps as the real one.
 */
interface LocalTopic extends Omit<TopicData, "turn" | "openedByMe" | "agreementId"> {
  turn: "me" | "partner" | "mediator" | null;
}

interface LocalUs {
  space: { id: string; partner: string | null; plan: boolean; compareMe: boolean } | null;
  topics: LocalTopic[];
  agreements: Agreement[];
  appreciations: Appreciation[];
  weekly: Weekly | null;
}

const empty = (): LocalUs => ({
  space: null,
  topics: [],
  agreements: [],
  appreciations: [],
  weekly: null,
});

const PARTNER = "Meera (demo)";
const MEDIATOR: Record<number, string> = {
  1: "(Development mode: the mediator is scripted.) Thank you for opening this. Meera, what is your side?",
  2: "You both want to feel heard here. Where you differ is how to get there. Is that a fair summary for each of you?",
  3: "Here are two options: 1. One of you plans this week, the other next week. 2. You decide together every Sunday. Which one fits, or how would you change it?",
  4: "You chose an option together. I'll write it up as a draft agreement for both of you to accept.",
};

const id = () =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const inDays = (days: number) => {
  const d = new Date(`${today()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const now = () => new Date().toISOString();

export class LocalUsApi implements UsApi {
  readonly kind = "development" as const;
  private listeners = new Set<() => void>();

  constructor(
    private readonly storage: KeyValueStore,
    private readonly userId: string,
    private readonly delayMs = 25,
  ) {}

  private get key() {
    return `surrender.dev-us.${this.userId}`;
  }
  private async load(): Promise<LocalUs> {
    const raw = await this.storage.getItem(this.key);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<LocalUs>) } : empty();
  }
  private async update<T>(fn: (d: LocalUs) => T): Promise<T> {
    const data = await this.load();
    const result = fn(data);
    await this.storage.setItem(this.key, JSON.stringify(data));
    for (const listener of this.listeners) listener();
    return result;
  }
  private async speak(text: string, onDelta: (t: string) => void) {
    for (const word of text.split(/(?<= )/)) {
      await new Promise((r) => setTimeout(r, this.delayMs));
      onDelta(word);
    }
  }

  async getSpace(): Promise<SpaceData> {
    const d = await this.load();
    if (!d.space) return { space: null, topics: [], agreements: [], appreciations: [] };
    const month = today().slice(0, 7);
    return {
      space: {
        id: d.space.id,
        partner: d.space.partner ? { name: d.space.partner } : null,
        pendingInviteExpiresAt: null,
        plan: d.space.plan,
        limits: {
          topicsThisMonth: d.topics.filter((t) => t.createdAt.slice(0, 7) === month).length,
          topicsPerMonth: d.space.plan ? null : 1,
          activeAgreements: d.agreements.filter((a) => a.status === "active").length,
          activeAgreementsMax: d.space.plan ? null : 3,
        },
        compare: { meAgreed: d.space.compareMe, partnerAgreed: true },
      },
      topics: d.topics.map((t) => this.summary(t)).reverse(),
      agreements: [...d.agreements].reverse(),
      appreciations: [...d.appreciations].reverse(),
    };
  }

  private summary(t: LocalTopic): TopicSummary {
    const { messages: _messages, ...rest } = t;
    return { ...rest, openedByMe: true };
  }

  async createInvite(): Promise<Result<{ token: string; url: string; expiresAt: string }>> {
    return this.update((d) => {
      if (d.space?.partner) return { ok: false, error: { error: "already_paired" } };
      // The demo partner joins at once, so every screen can be tried alone.
      d.space = { id: id(), partner: PARTNER, plan: false, compareMe: false };
      const token = id().replace(/-/g, "");
      return {
        ok: true,
        value: { token, url: `http://localhost:3000/u/${token}`, expiresAt: inDays(7) },
      };
    });
  }
  async previewInvite() {
    return { inviterName: "Meera", message: null, expiresAt: inDays(7), state: "valid" as const };
  }
  async acceptInvite(): Promise<Result<{ spaceId: string }>> {
    return this.update((d) => {
      d.space = { id: id(), partner: PARTNER, plan: false, compareMe: false };
      return { ok: true, value: { spaceId: d.space.id } };
    });
  }
  async leaveSpace() {
    await this.update((d) => Object.assign(d, empty()));
  }

  async getComparison(): Promise<Comparison> {
    const d = await this.load();
    const agreed = !!d.space?.compareMe;
    const areas = agreed
      ? [
          { area: "money" as const, myStance: "i_lead" as const, partnerStance: "i_lead" as const },
          {
            area: "household" as const,
            myStance: "shared" as const,
            partnerStance: "shared" as const,
          },
        ].map((a) => ({
          ...a,
          myNonNegotiable: false,
          partnerNonNegotiable: false,
          aligned: a.myStance === "shared" && a.partnerStance === "shared",
        }))
      : [];
    return {
      meAgreed: agreed,
      partnerAgreed: true,
      areas,
      suggestedTopics: areas.filter((a) => !a.aligned).map((a) => a.area),
    };
  }
  async setCompareConsent(agree: boolean) {
    await this.update((d) => {
      if (d.space) d.space.compareMe = agree;
    });
  }

  /** The mediator's scripted turn, then the demo partner's reply when it is their turn. */
  private async round(topicId: string, onDelta: (t: string) => void): Promise<TurnResult> {
    const d = await this.load();
    const topic = d.topics.find((t) => t.id === topicId);
    if (!topic) return { ok: false, error: { error: "not_found" } };
    const text = MEDIATOR[topic.step] ?? "";
    await this.speak(text, onDelta);
    return this.update((data) => {
      const t = data.topics.find((x) => x.id === topicId) as LocalTopic;
      const push = (author: TopicLine["author"], body: string) =>
        t.messages.push({ id: id(), author, text: body, createdAt: now() });
      push("mediator", text);
      let agreementId: string | null = null;
      if (t.step === 1) {
        // The demo partner gives their side straight away.
        push("partner", "I hear you. I've been tired, and I'd like some time to rest too.");
        push("mediator", MEDIATOR[2] as string);
        t.step = 3;
        t.turn = "me";
      } else if (t.step === 3) {
        t.step = 4;
        t.turn = "me";
      } else if (t.step === 4) {
        agreementId = id();
        data.agreements.push({
          id: agreementId,
          topicId: t.id,
          title: t.title,
          body: "We take turns planning the weekend; the other has the final say on Sunday.",
          status: "draft",
          reviewOn: inDays(21),
          acceptedByMe: false,
          acceptedByPartner: true,
          createdAt: now(),
          proposal: null,
          myReview: null,
          partnerReview: null,
        });
        t.step = 5;
        t.turn = null;
      }
      return { ok: true, topicId, step: t.step, turn: t.turn, agreementId };
    });
  }

  async openTopic(input: { title: string; message: string }, onDelta: (t: string) => void) {
    const d = await this.load();
    if (!d.space?.partner) return { ok: false as const, error: { error: "no_partner" } };
    const month = today().slice(0, 7);
    if (!d.space.plan && d.topics.some((t) => t.createdAt.slice(0, 7) === month))
      return { ok: false as const, error: { error: "plan_required", limit: "topics" as const } };
    const topicId = id();
    await this.update((data) =>
      data.topics.push({
        id: topicId,
        title: input.title,
        step: 1,
        status: "open",
        turn: "mediator",
        suggestedFromArea: null,
        createdAt: now(),
        messages: [{ id: id(), author: "me", text: input.message, createdAt: now() }],
      }),
    );
    return this.round(topicId, onDelta);
  }

  async getTopic(topicId: string): Promise<TopicData | null> {
    const d = await this.load();
    const t = d.topics.find((x) => x.id === topicId);
    if (!t) return null;
    const agreement = d.agreements.find((a) => a.topicId === topicId);
    return { ...t, openedByMe: true, agreementId: agreement?.id ?? null };
  }

  async sendTopicMessage(topicId: string, message: string, onDelta: (t: string) => void) {
    const ready = await this.update((d) => {
      const t = d.topics.find((x) => x.id === topicId);
      if (!t || t.turn !== "me" || t.status !== "open") return false;
      t.messages.push({ id: id(), author: "me", text: message, createdAt: now() });
      t.messages.push({
        id: id(),
        author: "partner",
        text: "That works for me.",
        createdAt: now(),
      });
      t.turn = "mediator";
      return true;
    });
    if (!ready) return { ok: false as const, error: { error: "not_your_turn" } };
    return this.round(topicId, onDelta);
  }
  continueTopic(topicId: string, onDelta: (t: string) => void) {
    return this.round(topicId, onDelta);
  }
  async setTopicStatus(topicId: string, action: "resume" | "close") {
    await this.update((d) => {
      const t = d.topics.find((x) => x.id === topicId);
      if (t) t.status = action === "resume" ? "open" : "closed";
    });
  }

  async createAgreement(input: {
    title: string;
    body: string;
    reviewInDays: number;
    topicId?: string;
  }) {
    return this.update((d): Result<Agreement> => {
      const topic = input.topicId ? d.topics.find((x) => x.id === input.topicId) : undefined;
      if (topic) {
        topic.step = 5;
        topic.turn = null;
      }
      const a: Agreement = {
        id: id(),
        topicId: topic?.id ?? null,
        title: input.title,
        body: input.body,
        status: "draft",
        reviewOn: inDays(input.reviewInDays),
        acceptedByMe: true,
        // The demo partner accepts everything.
        acceptedByPartner: true,
        createdAt: now(),
        proposal: null,
        myReview: null,
        partnerReview: null,
      };
      d.agreements.push(a);
      return { ok: true, value: a };
    });
  }
  async agreementAction(agreementId: string, action: "accept" | "decline" | "end") {
    return this.update((d): Result<{ status: AgreementStatus }> => {
      const a = d.agreements.find((x) => x.id === agreementId);
      if (!a) return { ok: false, error: { error: "not_found" } };
      if (action === "accept") {
        const active = d.agreements.filter((x) => x.status === "active").length;
        if (!d.space?.plan && active >= 3)
          return { ok: false, error: { error: "plan_required", limit: "agreements" } };
        a.acceptedByMe = true;
        if (a.acceptedByPartner) a.status = "active";
        const t = d.topics.find((x) => x.id === a.topicId);
        if (t && a.status === "active") t.status = "agreed";
      } else a.status = "ended";
      return { ok: true, value: { status: a.status } };
    });
  }
  async editAgreement(
    agreementId: string,
    input: { title: string; body: string; reviewInDays: number },
  ) {
    return this.update((d): Result<unknown> => {
      const a = d.agreements.find((x) => x.id === agreementId);
      if (!a) return { ok: false, error: { error: "not_found" } };
      // The demo partner accepts every change at once.
      Object.assign(a, {
        title: input.title,
        body: input.body,
        reviewOn: inDays(input.reviewInDays),
        status: a.status === "draft" ? "draft" : "active",
        acceptedByMe: true,
        acceptedByPartner: true,
        proposal: null,
      });
      return { ok: true, value: null };
    });
  }
  async reviewAgreement(agreementId: string, outcome: "working" | "needs_change") {
    await this.update((d) => {
      const a = d.agreements.find((x) => x.id === agreementId);
      if (!a) return;
      // The demo partner always says it is working, so one review completes the round.
      a.status = outcome === "working" ? "active" : "needs_change";
      if (outcome === "working") a.reviewOn = inDays(30);
      a.myReview = null;
      a.partnerReview = null;
    });
  }

  async sendAppreciation(body: string) {
    return this.update((d) => {
      if (d.appreciations.some((a) => a.from === "me" && a.day === today()))
        return { ok: false as const, error: { error: "already_sent_today" } };
      d.appreciations.push({ from: "me", body, day: today(), createdAt: now() });
      return { ok: true as const };
    });
  }

  private week(d: LocalUs): Weekly {
    const monday = new Date(`${today()}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const week = monday.toISOString().slice(0, 10);
    if (d.weekly?.week !== week)
      d.weekly = {
        week,
        scheduledFor: null,
        completedAt: null,
        agreementId: null,
        mine: null,
        partnerAnswered: true,
        partner: null,
      };
    return d.weekly;
  }
  async getWeekly(): Promise<Result<Weekly>> {
    return this.update((d) => {
      if (!d.space?.plan) return { ok: false, error: { error: "plan_required", limit: "weekly" } };
      return { ok: true, value: this.week(d) };
    });
  }
  async scheduleWeekly(at: Date): Promise<Result<unknown>> {
    return this.update((d) => {
      this.week(d).scheduledFor = at.toISOString();
      return { ok: true, value: null };
    });
  }
  async answerWeekly(answers: WeeklyAnswers) {
    return this.update((d) => {
      const w = this.week(d);
      w.mine = answers;
      w.partner = {
        wentWell: "Our Sunday walk.",
        adjust: "Less time on phones.",
        tryNext: "Cook together once.",
      };
      return { ok: true as const };
    });
  }
  async completeWeekly(agreement?: { title: string; body: string; reviewInDays: number }) {
    let agreementId: string | null = null;
    if (agreement) {
      const created = await this.createAgreement(agreement);
      if (created.ok) agreementId = created.value.id;
    }
    return this.update((d): Result<unknown> => {
      const w = this.week(d);
      w.completedAt = now();
      w.agreementId = agreementId;
      return { ok: true, value: null };
    });
  }

  /** Development only: switches the couple plan on, as a store purchase would. */
  async setPlan(on: boolean) {
    await this.update((d) => {
      if (d.space) d.space.plan = on;
    });
  }

  subscribe(_spaceId: string, onChange: () => void) {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }
}
