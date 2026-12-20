# Data model

Data lives in four Postgres schemas, split by who is allowed to read it. Every table has row-level security switched on, and a table without a tested access rule does not ship.

## Schemas

| Schema | Holds | Who can read a row |
| --- | --- | --- |
| `core` | Accounts, profiles, expectations, lesson content, subscriptions | The member it belongs to. Lesson content is readable by everyone |
| `private` | Coach conversations, check-ins, coach memory, reflections | Only the member who owns it |
| `shared` | Spaces, topics, mediated messages, agreements, appreciation | Only the two members of that space |
| `ops` | Usage counters, safety events, audit log | Server functions only. Never the app |

A `match` schema is added in Release 3.

## Core tables

| Table | Main columns | Notes |
| --- | --- | --- |
| `profiles` | id, display\_name, date\_of\_birth, relationship\_status, language, reminder\_time, timezone | The id is the login user's id |
| `expectation_answers` | member\_id, area, stance, non\_negotiable, note | One row per member per area, seven areas |
| `lessons` | id, position, title, body, version, published | Content is data, so text changes need no app release |
| `subscriptions` | id, space\_id, plan, status, store, renews\_at | Written only by the billing webhook |
| `push_tokens` | member\_id, token, platform | One member can have several devices |
| `waitlist` | contact, age, city, gender, status, headline\_variant, invited\_by | Used by the website only |

## Private tables

| Table | Main columns | Notes |
| --- | --- | --- |
| `coach_threads` | id, member\_id, started\_at, summary | The summary keeps long conversations cheap to continue |
| `coach_messages` | thread\_id, member\_id, role, body, created\_at | Body is encrypted |
| `checkins` | member\_id, day, mood, body, coach\_reply | One per member per day. Body and reply are encrypted |
| `coach_memory` | member\_id, kind, content, status, source\_thread | Kind is stage, goal, commitment or fact. The member can see and delete every row |
| `lesson_progress` | member\_id, lesson\_id, answer, reflection, completed\_at | Reflection is encrypted |
| `reflections` | member\_id, period, body | The monthly progress reflection, encrypted |

## Shared tables

| Table | Main columns | Notes |
| --- | --- | --- |
| `spaces` | id, status, created\_by, created\_at, closed\_at | One per couple |
| `space_members` | space\_id, member\_id, joined\_at | A constraint allows at most two members per space |
| `invites` | id, space\_id, token\_hash, message, expires\_at, accepted\_by | Only a hash of the invite token is stored |
| `expectation_shares` | space\_id, member\_id, agreed\_at | Comparison is allowed only when both members have a row |
| `topics` | id, space\_id, title, step, status, opened\_by, suggested\_from\_area | Step runs from 1 to 5 |
| `topic_messages` | topic\_id, author\_kind, author\_id, body, created\_at | Author is a member or the mediator. Body is encrypted |
| `agreements` | id, space\_id, topic\_id, title, body, status, review\_on, accepted\_a\_at, accepted\_b\_at | Active only when both acceptance times are set |
| `agreement_reviews` | agreement\_id, member\_id, outcome, created\_at | Outcome is working or needs change |
| `appreciations` | space\_id, from\_member, body, day | One per member per day |
| `weekly_checkins` | space\_id, week, answers, agreement\_id | At most one new agreement per check-in |

## Ops tables

| Table | Main columns | Notes |
| --- | --- | --- |
| `usage_daily` | member\_id, day, coach\_messages, tokens\_in, tokens\_out | Enforces the daily limit and tracks AI cost per member |
| `safety_events` | id, member\_id, context, category, action\_taken, created\_at | Records that something was flagged. It never stores the message text |
| `audit_log` | actor, action, target, created\_at | Every admin action and every account deletion |

## Access rules

1. **Private rows belong to one member.** A row in `private` is readable and writable only where its member\_id is the logged-in member.
2. **Shared rows belong to one space.** A row in `shared` is readable only by members listed in `space_members` for that space.
3. **Two database roles, never combined.** The coach function connects with a role that has rights on `core` and `private` only. The mediator function connects with a role that has rights on `core` and `shared` only. No function holds both.
4. **Expectations are compared by the database.** A database function returns the comparison for a space, and only when both partners have agreed. Neither partner's raw answers are sent to the other's phone before that.
5. **The app never touches `ops`.**
6. **No admin screen reads message bodies.** Support works from metadata. Reading content needs a deliberate, logged action by the founder.

## Deleting and leaving

| Action | What happens |
| --- | --- |
| A member deletes one coach conversation or memory | Removed at once |
| A partner leaves a shared space | The space closes for both. Each keeps a read-only copy of the agreements they accepted. Topic messages are deleted |
| A member deletes their account | All `private` rows are deleted at once. Any shared space closes as above. The login is removed |
| Backups | Deleted data can remain in encrypted backups for up to 30 days, and the privacy policy says so |

Whether a partner may keep the text of agreements after the other leaves is a question for the lawyer.

## Retention

| Data | Kept for |
| --- | --- |
| Coach messages, check-ins and memory | Until the member deletes them or their account |
| Shared topics and agreements | Until the space closes |
| Safety events | 12 months |
| Usage counters | 13 months |
| Waitlist entries | Until six months after public release, or on request |

## Conventions

- Ids are UUIDs, and timestamps include a time zone.
- Every schema change is a SQL migration file in the repository, applied the same way in every environment.
- Every table has an automated test proving that another member cannot read it.
- Encrypted fields are encrypted by the server function before they are stored. The Security and privacy document explains the keys.
- Anything we filter or sort by is a real column, not a field inside JSON.
