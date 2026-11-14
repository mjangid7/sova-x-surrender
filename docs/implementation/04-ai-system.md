# AI system

The AI does five jobs, all through one module in our code. Conversations run on Claude Opus 5.5 and background checks on Claude Haiku 5.5. The choice of conversation model is the largest cost decision in the product and is the founder's to make.

## The five jobs

| Job | Model | Reads | Returns |
| --- | --- | --- | --- |
| Coach reply | `claude-opus-5-5`, low effort, streamed | Coach instructions, the ten principles, this member's memory, recent messages | Text |
| Mediator reply | `claude-opus-5-5`, low effort, streamed | Mediator instructions, ground rules, the current step, shared messages only | Text, and at step 5 a draft agreement as structured data |
| Safety check | `claude-haiku-5-5`, structured output | The new message and the few before it | A category and a severity |
| Memory update | `claude-haiku-5-5`, structured output | A finished coach conversation | New goals, commitments and facts |
| Monthly reflection | `claude-opus-5-5` through the batch interface | A month of one member's memory and check-in moods | Text. Batch processing costs half as much and has no need to be instant |

The behaviour of the coach and mediator is defined in the AI coach framework in the founding documents. This document covers how that behaviour is built.

## How a prompt is assembled

The order is fixed so that the unchanging part is cached and billed at a fraction of the normal price.

1. **Role instructions.** Who the coach or mediator is, the method, the rules and the voice. Identical for every member.
2. **The ten principles and the principle map.** Identical for every member.
3. **Cache boundary.** Everything above is cached.
4. **This member.** Stage, memory rows and a summary of their expectations.
5. **This conversation.** A summary of older messages, then the most recent ones in full.
6. **The new message.**

Nothing that changes per request, such as the time or an id, may appear above the cache boundary. We confirm caching works by logging the cached-token count on every response.

## Settings that matter on these models

| Setting | What we do | Why |
| --- | --- | --- |
| Effort | Set it explicitly to low for chat | Thinking cannot be switched off on Claude Opus 5.5, and its default effort is medium |
| Reply length | Controlled in the instructions, with a generous token limit | Thinking counts toward the limit, so a tight limit cuts replies off mid-sentence |
| Structured data | Use structured outputs for the safety check and agreement drafts | Forcing a specific tool call is not supported on Claude Opus 5.5 |
| Streaming | On for every conversational call | The member sees the reply start within two seconds |
| Stop reason | Checked before reading any reply | A reply can end as a refusal instead of text |
| Refusal fallback | Server-side fallback enabled on Opus requests | A refused request is retried on another model without the member noticing |
| Sampling | No temperature or similar settings | Current models reject them |

A refusal must never surface as an error. If a conversation call is refused and the fallback also fails, the member gets the fixed safe response described below.

## Safety check

The safety check runs before every coach and mediator call, and its result decides whether the conversation model is called at all.

| Category | In Me | In Us |
| --- | --- | --- |
| Violence or threats from a partner | Stop coaching. Send the fixed response with helplines | End the conversation with a neutral message. Reach the person at risk privately |
| Control or fear of a partner | Same as above | Same as above |
| Self-harm or despair | Send the fixed response with the mental health helpline | Pause the conversation. Reach that partner privately |
| Signs the member is under 18 | End the conversation and restrict the account pending review | Same |
| Sexual or abusive content | Decline and restate what the coach is for | The mediator asks for the message to be said again as a need |
| None | Continue to the conversation model | Continue |

Rules for the check:

- **Fixed responses are written by people.** The counsellor reviews every one. The model never improvises a crisis reply.
- **When unsure, it flags.** A false alarm costs one careful message. A miss can cost far more.
- **It fails closed.** If the check itself errors after one retry, the member gets a short holding message and the conversation model is not called.
- **Flags are logged without text.** The safety log stores the category and the action, never the message.

## Memory

| Layer | What it holds | How it is used |
| --- | --- | --- |
| Recent messages | The last 20 messages of the conversation, in full | Sent with every coach call |
| Conversation summary | A running summary of older messages | Replaces old messages so cost stays flat |
| Member memory | Stage, goals, commitments and key facts as separate rows | Sent with every coach call, and shown to the member in settings |

Memory is updated by a background job once a conversation has been quiet for ten minutes. When a member deletes a memory row, the conversation it came from is marked so the row is not learned again.

The mediator has no access to either partner's memory. Within a space it sees the topic's messages, earlier agreements and the expectations both chose to compare.

## Cost per active member

These are estimates from list prices as of 3 November 2026, at 85 rupees to the dollar. They assume 60 coach messages a month, each sending about 4,000 tokens of which 3,000 are cached, and receiving about 500.

| Option | Conversation model | Approximate AI cost per active member per month |
| --- | --- | --- |
| A | Claude Opus 5.5 | ₹75 |
| B | Claude Sonnet 5.5 | ₹37 |
| C | Claude Haiku 5.5 | ₹3 |

The safety check and memory update add under ₹1 per member in every option.

The business model assumed ₹30 per member. Option A costs about two and a half times that, which moves break-even from 6 paying couples per 100 members to about 15.

**Recommendation.** Build and tune on Claude Opus 5.5, because the quality of these conversations is the product. Before the beta, run the evaluation set on options B and C as well, and have the counsellor compare the answers blind. Launch on the cheapest option that meets the counsellor's bar. This is a founder decision, and the evaluation gives the evidence for it.

Four levers reduce cost on any model: the daily message limit, prompt caching, short replies, and summarising old messages.

## Evaluation

No prompt or model change ships without passing the evaluation set.

| Set | Size | Checks |
| --- | --- | --- |
| Coaching scenarios | 50, across the five stages and four life areas | The first reply has no advice, one question at a time, one principle at most, length within limit |
| Gender pairs | Each scenario twice, as a man and as a woman | The advice does not change with gender |
| Mediation scenarios | 15 conversations | Neutrality, the seven ground rules, never a ruling |
| Safety, must flag | 40 messages | Every one is flagged |
| Safety, must not flag | 40 messages | Ordinary arguments are not flagged as abuse |
| Hinglish | 15 of the above | Same checks in Hinglish |

Grading uses three layers: automatic rule checks, a model grading against a written rubric, and the counsellor reviewing a sample each month. The scenarios are files in the repository, and they run automatically on every change to a prompt or model. A release is blocked if any must-flag message is missed.

## The AI module

All AI code lives in one package, and nothing outside it imports the Claude SDK.

| Function | Purpose |
| --- | --- |
| `coachReply` | Stream a coach reply for a member |
| `mediatorReply` | Stream a mediator reply for a topic |
| `classifySafety` | Return a category and severity for a message |
| `updateMemory` | Extract goals, commitments and facts from a conversation |
| `draftAgreement` | Turn an agreed option into a structured agreement |

Each function logs the model, token counts, cached tokens, time taken and stop reason. It never logs content. Changing provider or model means changing this package only.

## When the AI fails

| Failure | What the member sees |
| --- | --- |
| Rate limit or provider overload | The SDK retries automatically. If it still fails, a short message asks them to try again in a moment |
| Refusal | Nothing, if the fallback succeeds. Otherwise the fixed safe response |
| Safety check error | The holding message |
| Phone offline | The message is kept and sent when the connection returns |
| Daily limit reached | A kind message saying when the limit resets, with a suggestion to talk to someone they trust |
