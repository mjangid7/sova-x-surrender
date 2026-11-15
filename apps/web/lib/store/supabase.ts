import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SiteStore } from "./types";
import type { QuizSummary } from "@surrender/shared";

/** The website's store on Supabase, using the service role from server code only. */
export class SupabaseStore implements SiteStore {
  private readonly db: ReturnType<SupabaseClient["schema"]>;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).schema("core");
  }

  async recordEvent(
    kind: Parameters<SiteStore["recordEvent"]>[0],
    visitorId: string,
    variant: string,
  ) {
    const { error } = await this.db
      .from("site_events")
      .upsert(
        { kind, visitor_id: visitorId, headline_variant: variant },
        { onConflict: "kind,visitor_id", ignoreDuplicates: true },
      );
    if (error) throw error;
  }

  async saveQuizResult(input: Parameters<SiteStore["saveQuizResult"]>[0]) {
    const { error } = await this.db.from("quiz_results").insert({
      ...input,
      style: input.summary.style,
    });
    if (error) throw error;
  }

  async getQuizResult(shareCode: string) {
    const { data, error } = await this.db
      .from("quiz_results")
      .select("share_code, summary, display_name")
      .eq("share_code", shareCode)
      .maybeSingle();
    if (error) throw error;
    return data
      ? {
          share_code: data.share_code as string,
          summary: data.summary as QuizSummary,
          display_name: data.display_name as string | null,
        }
      : null;
  }

  async addSignup(signup: Parameters<SiteStore["addSignup"]>[0]) {
    let invitedBy: string | null = null;
    if (signup.invite_code) {
      const { data } = await this.db
        .from("waitlist_invites")
        .select("id")
        .eq("code", signup.invite_code)
        .maybeSingle();
      invitedBy = (data?.id as string | undefined) ?? null;
    }
    const { data, error } = await this.db
      .from("waitlist")
      .insert({
        contact: signup.contact,
        age: signup.age,
        city: signup.city,
        gender: signup.gender,
        relationship: signup.relationship,
        language: signup.language,
        headline_variant: signup.headline_variant,
        invited_by: invitedBy,
        consent_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") return null;
      throw error;
    }
    const id = data.id as string;
    if (signup.result_code) {
      await this.db
        .from("quiz_results")
        .update({ waitlist_id: id })
        .eq("share_code", signup.result_code)
        .is("waitlist_id", null);
    }
    return id;
  }

  async createInvite(fromWaitlistId: string, code: string) {
    const { error } = await this.db
      .from("waitlist_invites")
      .insert({ code, from_waitlist_id: fromWaitlistId });
    if (error) throw error;
  }

  async openInvite(code: string) {
    const { data, error } = await this.db
      .from("waitlist_invites")
      .select("id, from_waitlist_id, first_opened_at")
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { exists: false, inviterName: null };
    if (!data.first_opened_at) {
      await this.db
        .from("waitlist_invites")
        .update({ first_opened_at: new Date().toISOString() })
        .eq("id", data.id);
    }
    const { data: result } = await this.db
      .from("quiz_results")
      .select("display_name")
      .eq("waitlist_id", data.from_waitlist_id)
      .not("display_name", "is", null)
      .limit(1)
      .maybeSingle();
    return { exists: true, inviterName: (result?.display_name as string | undefined) ?? null };
  }

  async gate1(since: Date) {
    const { data, error } = await this.db.rpc("gate1_measures", { since: since.toISOString() });
    if (error) throw error;
    const row = (data as Awaited<ReturnType<SiteStore["gate1"]>>[])[0];
    if (!row) throw new Error("gate1_measures returned no row");
    return row;
  }

  async headlines(since: Date) {
    const { data, error } = await this.db.rpc("headline_measures", { since: since.toISOString() });
    if (error) throw error;
    return data as Awaited<ReturnType<SiteStore["headlines"]>>;
  }
}
