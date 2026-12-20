# Coach agent harness: a light, low-cost AI coach

The AI coach as a small agent: a knowledge graph of everything Surrender teaches, one small model (Gemini 3.5 Flash-Lite, `gemini-3.5-flash-lite`, thinking LOW), and a harness that keeps each task to one or two calls with a free fallback at every step. It builds on the selection rules, help loop and answer cache in [07-personalisation-and-ai-tech-design.md](07-personalisation-and-ai-tech-design.md), and fits the model contract in [04-ai-system.md](04-ai-system.md).

## 1. Why this shape

The app's AI work is light: short coach replies, a few reflection questions, now and then a short story. It doesn't need a large model, a vector database or a multi-step agent framework. What it needs:

- **Grounding.** Answers should come from what Surrender already teaches (about 1,350 cited questions, stories, guides and lessons), not from the model's general knowledge.
- **Low cost per member.** Cents a month, not dollars.
- **Safety first,** with no model in the loop for a crisis.
- **Works offline.** If the model is down, slow or over budget, the member still gets a useful answer.

## 2. Pieces

| Piece           | File                                                                                      | What it does                                                                                                                                                                                                                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Knowledge graph | `packages/ai/src/harness/knowledge.ts`                                                    | Every question, story, guide, lesson, need and source as a node, linked by topic, need, situation, audience and citation. Searched with BM25 keyword scoring plus graph hops (need → topics → items, need → linked lessons). Filters to what fits the member: age, stage, situation, children, gender. In memory; builds in milliseconds |
| Harness         | `packages/ai/src/harness/agent.ts`                                                        | The three tasks (reply, questions, story), with safety, cache, budget, retrieval, one model call, grounding and fallback                                                                                                                                                                                                                 |
| Gemini adapter  | `packages/ai/src/harness/gemini.ts`                                                       | Plain HTTPS to `generateContent`, JSON output against a schema, usage and cost logging. No SDK. Meets the same `LanguageModel` contract as the Claude adapter, so either can be used                                                                                                                                                     |
| Server          | `packages/ai/src/harness/server.ts`                                                       | A small HTTP server (`/coach/reply`, `/coach/questions`, `/coach/story`, `/health`) on port 8787. The same handlers move into a server function for production                                                                                                                                                                           |
| App client      | `apps/mobile/src/lib/agent.ts`, `components/agent-sync.tsx`, `components/agent-cards.tsx` | Finds the agent on the dev machine, sends the member's profile and needs (never their name or phone), falls back to on-device rules on any failure                                                                                                                                                                                       |

## 3. How a task runs

```
message ─► 1 safety keywords ─(crisis)─► fixed, human-written reply (no model)
              │
              ▼
           2 cache (questions, stories) ─(hit)─► answer
              │
              ▼
           3 budget (tokens per member per day) ─(over)─► app's rules answer
              │
              ▼
           4 retrieve: needs read from the message + needs the app knew
                       → 6 best items from the graph that fit this member
              │
              ▼
           5 one JSON call to the model with those items
                (it may ask for one more search; at most 2 calls)
              │
              ▼
           6 ground: picks must be retrieved ids; stories must pass the content schema
           7 check: the model's own safety flag replaces its reply with the fixed one
           8 store: questions and stories go to the cache for the next member like this one
```

With no API key, step 5 is done by rules over the retrieved items, so every screen still works.

### What each task returns

- **reply:** a short coach message (at most about 110 words, ending in one question), up to two library items to suggest, an optional follow-up question, a safety flag.
- **questions:** three reflection questions written for the member's profile and needs. Cached by profile pattern (gender, age, stage, situation, children, needs), never by anything they wrote.
- **story:** a 3 to 5 frame illustrated story with lesson, plan and practice line, validated against the same schema as the hand-written library, citing the sources of the items it was grounded on. Cached by profile pattern and topic. If it fails validation, the best library story is used.

## 4. Where members see it

- **Coach › Talk:** replies come from the agent when it's running.
- **Your plan:** "A story written for you" (opens like any library story and is kept to read again), and "Questions written for you".
- Every screen falls back to the on-device rules, and looks the same whichever path answered.

## 5. Cost

The default model is **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`) with thinking kept LOW. Third-party price lists give $0.30 input and $2.50 output per million tokens. Thinking tokens are billed as output, which is why thinking stays LOW. Check these against Google's pricing page and update `PRICES` in `gemini.ts`.

| Task        | Input tokens | Output tokens (incl. thinking) | Cost each | Notes                            |
| ----------- | ------------ | ------------------------------ | --------- | -------------------------------- |
| Coach reply | ~1,200       | ~180 + ~150                    | ~$0.0012  | 6 library items, last 6 messages |
| Questions   | ~800         | ~120 + ~150                    | ~$0.0009  | Cached across similar members    |
| Story       | ~900         | ~900 + ~200                    | ~$0.0030  | Cached across similar members    |

Measured on 19 November 2026 with a real key: a coach reply used about 700 input and 130 output tokens (about $0.0005, 1.5 s), and a set of questions about 580 and 80 (about $0.0004). That is under half the estimates above.

A member who sends five coach messages a day and gets questions daily and a story weekly costs roughly **$0.20 a month (about ₹17)**, less as the cache fills. The daily token cap (40,000 by default, `AGENT_DAILY_TOKENS`) bounds the worst case at about $0.06 a day per member. The server logs every call's tokens (thinking included) and the running cost, so the estimates can be replaced with real numbers within a day of use.

Other settings: `GEMINI_MODEL=gemini-2.5-flash-lite` is cheaper ($0.10 / $0.40); `gemini-3.8-flash` is stronger at about two and a half times the price. `GEMINI_THINKING` takes `LOW`, `MEDIUM` or `HIGH`.

## 6. Privacy and safety

- The app sends the member's profile and need ids, the message and the last six messages. No name, phone or id; the `memberKey` is for the budget only.
- Crisis, violence and control words never reach the model; they get the fixed responses written for these cases (Tele-MANAS 14416, 181, 112).
- The model is told to flag concerns, and a flag replaces its reply with the fixed one.
- Safety items are only offered when safety is what the member is dealing with.
- Cached questions and stories hold no member text, so sharing them across members is safe by construction.
- The API key stays on the server: `packages/ai/.env.local` (gitignored). The app never sees it.

## 7. Running it

Settings live in `packages/ai/.env.local` (gitignored); `packages/ai/.env.example` lists them: `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), `GEMINI_THINKING`, `GEMINI_PROJECT`, `AGENT_SECRET`, `AGENT_PORT`, `AGENT_DAILY_TOKENS`.

```
pnpm --filter @surrender/ai agent
```

It listens on port 8787. With `GEMINI_API_KEY` in `packages/ai/.env.local` it uses Gemini 3.5 Flash-Lite (thinking LOW); without it, the free rules. To use Google Cloud's Agent Platform instead of the Developer API, add `GEMINI_PROJECT=<your Google Cloud project>` to the same file. The app finds it automatically in development (the Expo host's address, port 8787), including Expo Go on a phone on the same Wi-Fi. `EXPO_PUBLIC_AGENT_URL` points the app elsewhere.

## 8. Next steps

1. Move growth lessons and the needs vocabulary into `@surrender/shared` so the server stops importing app files.
2. Run the handlers in a server function next to the database, with the member's real id for the budget, and the cache in Postgres (`ai.responses`).
3. Add the existing LLM safety classifier (`classifySafety`) as a second check for replies, using the cheapest model.
4. Add a small evaluation set (the `evals` folder) for Gemini replies: tone, length, grounding, safety, Hinglish.
5. If keyword recall falls short, add Gemini embeddings as one more scorer in `Knowledge.search`, computed once per content release.
