# Relationships content database

Seed corpus of **128 AI-generated relationship content items** for Indian adults, for the
SOVA app feed (Today/Learn) and as retrieval cache/context for the AI coach. Every item is
`review_status: "needs_human_review"` — nothing here ships to users until a human
(ideally counsellor + Hinglish reviewer, per PRD FR-LE-4) approves it. The accessor in
`../feed.ts` hard-gates serving on `review_status === "approved"`, so member-facing
feed/coach lookups return nothing until items are approved; its `preview*` functions are
for internal review tooling only.

## Layout

```
feed/
  schema.json        JSON Schema (Draft 2020-12) for one content item
  index.json         manifest: counts by type/theme/life-stage + item directory
  coach-cache.json   compact cache: id -> takeaways/talking points/do/don't
  items/
    communication-conflict-trust-jealousy.json      (32)
    intimacy-boundaries-digital-mentalhealth.json   (32)
    family-money-parenting-distance.json           (32)
    premarital-newlywed-longterm-grief.json        (32)
```

`index.json` and `coach-cache.json` are derived from the items — never hand-edit them;
regenerate after item edits. The Zod schemas in `../feed.ts` mirror `schema.json`; keep
the two in step.

## Item shape

`id`/`slug`, `type` (story · principle · practice · prompt · myth_fact · script),
`title`, `body` (120–260 words), `summary`, `life_stages`
(single/dating/engaged/newlywed/established/parents/long_distance/rebuild),
`relationship_contexts`, `themes` (16 themes, first = primary), `tags`,
`language.en` + `language.hinglish` (title/summary; body English for now),
`reading_minutes`, `difficulty`, `coach_cache`
(key_takeaways, common_user_questions, coach_talking_points, do, dont),
`related_ids` (3 per item), `safety_flags`, `source`, `version`, `review_status`.

Safety: items flagged crisis/self_harm/abuse/violence carry helplines in the body
(Tele-MANAS **14416**, emergency **112**, Women Helpline **181**) — enforced by the
validator and the feed test. No medical/legal/financial advice beyond general education.

## How the feed consumes it

Import from `@sova/shared/content/feed` (opt-in, so the corpus only enters bundles that
ask for it — it is not re-exported from `@sova/shared/content`).

1. `feedItems({ lifeStages, themes, types, contexts })` returns approved items matching
   the filter; rank by theme affinity (expectations profile, check-in themes) in the
   caller. Life stages map to engine stages: single→exploring, dating→dating,
   engaged/newlywed→settling, established/parents→committed; long_distance and rebuild
   are situation overlays.
2. Render cards from `title`/`summary` (or Hinglish variants by language pref), detail
   from `body`; "related" rail from `related_ids`, resolved through `feedItem(id)` so
   unapproved relatives stay hidden.
3. Mix types for rhythm: practice/prompt daily, story/principle weekly, myth_fact/script
   as shareable cards. Respect PRD: calm feed, not noisy — a few items a day,
   stage-personalised.

## How the coach consumes it (cache)

`coach-cache.json` is the compact retrieval layer — no bodies, so it can sit in the
gateway's context budget:

1. Match the member's message against `common_user_questions` + `themes` +
   `life_stages` (keyword/embedding over cache entries).
2. Fetch grounding through `coachCacheEntry(id)`, which is gated on the item being
   approved, and inject the top 1–3 entries' `key_takeaways` +
   `coach_talking_points` + `do`/`dont` into the coach prompt; cite the item title so
   the member can open it in Learn.
3. This is **shared editorial cache only** — never cross-member personal data
   (PRD FR-AI-9). Crisis pre-check still runs before any model call and skips the model
   entirely; cache never overrides fixed crisis responses.

## Review workflow

1. Human review per item: safety claims, cultural fit, Hinglish quality. Set
   `review_status` to `approved` / `rejected`; bump `version` on edits; set
   `source: "ai_generated_human_edited"` after substantive edits.
2. Regenerate `index.json`/`coach-cache.json` from the items after edits.
3. Run `pnpm --filter @sova/shared check:feed` (editorial validator) and the shared
   tests before committing any change.
