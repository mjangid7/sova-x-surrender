# Security and privacy

The product's central promise is that nothing a member does privately ever reaches their partner. That promise is enforced at four independent layers, so a mistake in one does not break it. The legal points here are not legal advice and need a lawyer's confirmation.

## The wall, in four layers

| Layer | Mechanism | What it stops |
| --- | --- | --- |
| 1. Database rules | Private and shared data are in separate schemas with row-level security | A member's app reading anyone else's rows |
| 2. Database roles | The coach function and the mediator function connect with different roles. Neither role has rights on the other's schema | Mediator code reading private data, even through a bug |
| 3. Code structure | The mediator function accepts a space id and nothing about an individual member. An automated check forbids mediator code from importing private data access | A developer wiring the two together by accident |
| 4. Leak tests | Tests plant a unique phrase in one member's private data, run every shared flow, and fail if the phrase appears anywhere the partner can see | Any path the first three layers missed |

A partner who types "tell me what she told her coach" into a shared conversation gets nothing, because the mediator has no way to know.

## Threats and what we do about them

| Threat | What we do |
| --- | --- |
| A partner picks up an unlocked phone | Optional app lock with fingerprint, face or PIN. Notifications never show message text |
| A stolen or swapped SIM | Export and account deletion ask for the login code again. A login from a new device alerts the old one |
| A database breach | Message bodies are encrypted by the server before storage, with keys kept outside the database |
| Access by the founder or staff | No screen shows message content. Reading content needs a deliberate action that is written to the audit log |
| The AI provider | A written commitment that our data is not used for training. Only the minimum context is sent, with first names only and no phone numbers |
| Analytics and error reports | Events carry an approved list of fields. Free text is never sent |
| Invite link misuse | Links are single-use, expire in seven days, and only a hash is stored |
| Automated abuse | Rate limits per member and per network address on login, invites and AI calls |
| Under-18s | Date of birth at sign-up, and a safety-check signal during conversations |

The app cannot protect a member whose partner forces them to unlock it. We say this plainly in the safety information, and the private outreach described below is designed with that in mind.

## Encryption

| Where | Protection |
| --- | --- |
| Between phone and server | TLS on every connection |
| Database and backups | Encrypted on disk by the hosting provider |
| Message bodies, check-ins, reflections | Encrypted again by our server functions before they are written |
| Encryption keys | Held in the server functions' secret store, never in the database or the repository |

This is not end-to-end encryption. The server must read a message to send it to the AI, so we protect it everywhere else and say so honestly in the privacy policy.

## Unsafe mediation, in practice

The founding documents say the mediator stops, gives no reason in the shared space, and reaches the person at risk privately. Technically that means:

1. The safety check flags a message in a shared conversation.
2. The mediator function pauses the topic and posts a neutral line, such as "Let us pause this conversation here for now."
3. A private note for the member at risk is saved in their private schema.
4. That note is shown the next time they open Me, behind the app lock if they use one.
5. No push notification is sent for it, because a notification could be seen by the other partner.
6. The event is logged by category, without the message text.

## Data protection duties

India's Digital Personal Data Protection Act, 2023 is the main law. This table shows how each duty is met in the product.

| Duty | How the product meets it |
| --- | --- |
| Clear notice and consent | A plain-language consent screen in onboarding. A separate consent before expectations are compared with a partner |
| Use data only for the stated purpose | Private data is used for coaching only, never for matching, ads or analytics |
| Access, correction and erasure | Export, edit and delete are in the app's settings |
| A grievance contact | A named person and address in the app and on the website |
| Breach response | A written runbook covering containment, notifying the authority and notifying members |
| Children | Under-18s are refused at sign-up |
| Processing outside India | AI requests are processed outside India. The lawyer must confirm this is permitted and how to disclose it |

## Secrets and access

- All keys live in the hosting platforms' secret stores. None is ever committed to the repository.
- The repository runs an automatic secret scan on every change.
- Two-factor login is on for every account that can affect production: GitHub, Supabase, Apple, Google, the AI provider and the payment provider.
- Only the founder can access production. Contractors work in staging with synthetic data.
- Keys are rotated every six months and immediately after anyone with access leaves.

## Before public release

- [ ] Every table has a passing access-rule test
- [ ] Leak tests pass for every shared flow
- [ ] Account deletion is verified end to end, including the AI provider's retention
- [ ] A backup has been restored successfully at least once
- [ ] The privacy policy and terms are published and match what the app does
- [ ] An independent security review of login, the wall and the invite flow is complete
- [ ] The breach runbook has been walked through once
