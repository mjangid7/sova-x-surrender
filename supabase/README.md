# Database

Migrations in `migrations/` are applied in order, the same way in every environment. They only move forward: a mistake is fixed by a new migration, never by editing an old one.

## The privacy wall

| Schema | Holds | Who can read a row |
| --- | --- | --- |
| `core` | Profiles, expectations, lessons, subscriptions, waitlist | The member it belongs to. Published lessons are public. The waitlist is server-only |
| `private` | Coach threads and messages, check-ins, coach memory, lesson progress, reflections, safety notes | Only the owning member, and the coach service acting for them |
| `shared` | Spaces, invites, topics and messages, agreements, appreciation, weekly check-ins | Only the two members of that space, and the mediator service acting for one of them |
| `ops` | Usage counters, safety events, audit log | Server only, through narrow functions |

Two database roles keep the coach and the mediator apart:

| Role | Rights | Used by |
| --- | --- | --- |
| `coach_service` | `core` (its member only) and `private` | The coach, check-in, memory and reflection functions |
| `mediator_service` | `core` (names only) and `shared`, plus one function, `private.leave_safety_note`, that records a fixed category for a member at risk | The mediator, invite and agreement functions |

Server functions verify the member's login token, connect as one of these roles, and set `request.jwt.claims` for the transaction, so the same row-level policies apply. `core.acting_member()` reads it.

The roles are created without login. In each environment, give them a login once, with a password kept in the server functions' secret store and never in this repository:

```sql
alter role coach_service login password '<from the secret store>';
alter role mediator_service login password '<from the secret store>';
```

## Tests

`tests/` holds pgTAP tests. Every table has a test that another member cannot read it, and `04_privacy_wall.test.sql` plants a unique phrase in one member's private data and fails if their partner, or the mediator, can find it in anything they can read. Test data must not collide with `seed.sql`.

```sh
pnpm db:start && pnpm db:test
```
