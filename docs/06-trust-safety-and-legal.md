# Trust, safety and legal

Women will join only if the app is visibly safer than the alternatives, so safety is part of the product, not an add-on. The legal points below are from general knowledge and are not legal advice. A lawyer must confirm them before launch.

## Safety commitments to users

| Commitment | What it means in practice |
| --- | --- |
| Everyone is verified | Government ID check before any match is shown. No verified badge, no matching |
| Marital status is honest | Declared at sign-up. Lying about it is grounds for removal |
| No open browsing | Only suggested matches can see a profile |
| Respect is enforced | One-tap report and block. Abuse, pressure or contempt leads to removal, not a warning cycle |
| The coach is private | Coach conversations are never shown to matches, family or staff, and never used for matching or ads |
| Family sharing needs consent | A profile is shared with parents only after its owner agrees, and the link expires |
| You can leave completely | Delete the account and all data in one step |

## Coach safety

The coach is a relationship coach, not a therapist, and it says so at the start of every new conversation.

- **Violence, threats or control:** the coach stops coaching, says this is not something to work through alone, and gives the emergency number (112). Women are given the Women Helpline (181); men get Tele-MANAS (14416) and free legal aid (NALSA, 15100) instead, since 181 serves women; members who gave no gender get both routes. See [ops/helplines.md](ops/helplines.md).
- **Self-harm or despair:** the coach gives the national mental health helpline (Tele-MANAS, 14416) and encourages reaching a trusted person.
- **Pressure to stay:** the coach never advises anyone to accept abuse for the sake of commitment. Principle 1 applies to hard phases, not to harm.
- **One-sided stories:** the coach helps the user reflect on their own part and choices. It does not pass judgment on a person who is not present.
- **Medical, legal and financial matters:** the coach says what it cannot advise on and suggests a professional.

Helpline numbers were checked against official sources on 19 December 2026; the sources are in [ops/helplines.md](ops/helplines.md).

## Privacy between partners

The wall between Me and Us is the most important promise in the product: nothing a member does privately is ever shown to their partner.

| What | Who can see it |
| --- | --- |
| Private coach conversations, check-ins and reflections | Only that member |
| A member's expectations profile | That member. A partner sees it only after both agree to compare |
| Shared conversations and agreements | Both partners |
| Appreciation notes | Both partners |

The app never shows one partner the other's activity, location, or whether they spoke to the coach. Either partner can leave the shared space at any time, and it then closes for both.

## When mediation is unsafe

Mediation assumes two people who can both speak freely. Where one partner is afraid of the other, it can make things worse.

- **The mediator stops.** When it sees signs of fear, threats, control or violence, it ends the shared conversation with a neutral message.
- **It does not say why in the shared space.** Naming the reason in front of both partners could put one of them at risk.
- **It reaches the person at risk privately.** Both partners get a private note with the emergency number (112) and Tele-MANAS (14416), and women are also pointed to the Women Helpline (181).
- **It never advises confronting the other partner,** and never suggests that an agreement can fix abuse.

This behaviour must be designed and reviewed with a practising counsellor before Us launches.

## Who we keep out

The pitch can attract men who want obedience, not partnership. Four filters work against that.

1. The curriculum states plainly that both partners have a say, and it must be completed before chat.
2. The expectations quiz includes questions that reveal controlling attitudes, such as views on a partner's friends, phone and money.
3. Reports from matches are reviewed quickly, and a pattern of reports removes the account.
4. Public messaging never promises a submissive partner.

## Privacy and data

The app holds sensitive data: ID documents, marital history, expectations and coach conversations.

| Topic | Position |
| --- | --- |
| Law | India's Digital Personal Data Protection Act, 2023 applies. Consent, stated purpose and deletion on request are the core duties |
| ID documents | Verified through a licensed provider. The app stores the result, not the document, where possible |
| Coach conversations | Stored encrypted, visible only to the user, deletable at any time |
| AI provider | Contract must forbid using our users' conversations to train their models |
| Data location | To be decided with the lawyer |
| Sale of data | Never |

## Legal checklist before launch

- [ ] Register the business entity
- [ ] Privacy policy and terms of use, reviewed by a lawyer (drafts are at `/privacy` and `/terms` on the website, `apps/web/app/privacy` and `apps/web/app/terms`)
- [ ] Appoint a grievance officer and publish contact details, as Indian rules for online platforms require (the page is `/grievance`; set `GRIEVANCE_OFFICER_NAME` and `GRIEVANCE_OFFICER_EMAIL`)
- [ ] Confirm that describing the coach as coaching, not therapy, is sufficient
- [ ] Trademark search for the name Surrender
- [ ] App store rules for dating apps: age limits, reporting tools, content moderation
- [ ] Age check that enforces the minimum age of 18 and the matching age of 24
- [ ] Agreement with the ID verification provider
- [ ] Agreement with the AI provider covering data use
