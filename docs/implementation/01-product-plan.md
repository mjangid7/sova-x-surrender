# Product plan

The product ships in three releases before Match: the waitlist site, Me, and Us. Every feature below has a plain test for when it is done.

## Release 0: the waitlist site (weeks 1 to 2)

The site exists to measure Gate 1, so every feature produces a number.

| Feature | Done when |
| --- | --- |
| Landing page | Two or three headlines rotate, and sign-up rate is visible per headline |
| Expectations quiz | Seven questions finish in under three minutes and return a personal summary |
| Waitlist form | Age, city, gender and single or partnered are stored with recorded consent |
| Partner invite | A partnered person can send a link, and we can see whether the partner signs up |
| Shareable result | The quiz summary opens from a link without revealing the answers behind it |
| Founder dashboard | The five Gate 1 measures update daily without manual work |

## Release 1: Me (weeks 7 to 17)

Me must be worth opening every day for someone with no partner in the app.

| Feature | What the member can do | Done when |
| --- | --- | --- |
| Sign up and login | Join with a phone number and a code | A new member is inside the app in under 60 seconds. Under-18s are refused |
| Onboarding | Give name, date of birth, relationship status and language | Four screens or fewer, ending on the privacy promise |
| Expectations profile | Answer seven areas with a stance and any non-negotiable | Can stop and resume, and edit any answer later |
| Private coach | Talk through anything about relationships | The reply starts within two seconds, follows the five-step method, and recalls earlier commitments |
| Daily check-in | Answer two questions in two minutes | A reminder arrives at the chosen time, and the streak and coach reply appear |
| Ten principles | Work through ten short modules | Progress is saved, and module text can change without an app update |
| Progress reflection | See a private monthly summary | Generated on schedule and visible only to the member |
| Privacy controls | See and delete what the coach remembers, export data, delete the account | Deletion completes in one step and removes all private data |

Not in Release 1: anything shared with a partner, matching, and payments.

## Release 2: Us (weeks 18 to 27)

Us must take a couple from an invitation to their first kept agreement.

| Feature | What the couple can do | Done when |
| --- | --- | --- |
| Partner invite | Send an editable invitation by WhatsApp or SMS | The partner is inside the shared space within two minutes of tapping the link |
| Shared space | See topics, agreements and appreciation in one place | Both partners see the same state within one second of a change |
| Compare expectations | See where they agree and differ | Shown only after both agree. Each difference becomes a suggested topic |
| Mediated conversation | Talk a topic through with the mediator | Turn-taking works in real time, the mediator replies within three seconds, and it ends in a draft agreement |
| Agreements | Save who does what, with a review date | Saved only when both accept. A reminder arrives on the review date |
| Appreciation notes | Send one short thank-you a day | The partner is notified, and the note appears in the shared space |
| Weekly check-in | Spend fifteen minutes on three prompts together | Can be scheduled, and produces at most one new agreement |
| Couple plan | Pay once for both partners | One purchase unlocks both accounts, free limits are enforced, and restore works |
| Leave the space | End the shared space at any time | It closes for both, and private data is untouched |
| Unsafe mediation | Be protected when a conversation is unsafe | The behaviour in the Security and privacy document passes its test scenarios |

## Release 3: Match

Match is specified after Gate 3, using what Me and Us teach us. Its scope stays as described in the founding documents: ID verification, matching on expectations, guided first conversations and family sharing.

## Requirements that apply to every release

| Area | Requirement |
| --- | --- |
| Speed | The app opens in under three seconds on a mid-range Android phone |
| Poor networks | Screens show the last loaded content offline. Messages typed offline send when the connection returns |
| Devices | Android 8 and later, iOS 16 and later |
| Languages | English and Hinglish. All interface text lives in translation files from the first day |
| Accessibility | Text scales with the phone's setting, every control has a screen-reader label, and text contrast is at least 4.5 to 1 |
| Privacy | No message content in analytics, logs or error reports |

## From mockups to releases

| Release | Mockup screens |
| --- | --- |
| 0 | Welcome and Expectations quiz, adapted for the web |
| 1 | Welcome, Expectations quiz, Today, Daily check-in, Private coach, Ten principles, Module lesson |
| 2 | Invite your partner, Shared space, Mediated conversation, Agreements, Couple plan |
| 3 | Weekly matches, Match fit, Guided chat, Share with family |

Screens still to design before Release 1: onboarding, settings and privacy controls, the coach's safety message, and empty and error states.

## Definition of done

A feature is done only when all of these are true.

- [ ] It meets its "done when" test on a real Android phone and a real iPhone
- [ ] Its database access rules have automated tests
- [ ] Any AI behaviour it adds passes the evaluation set
- [ ] It works with large text and a screen reader
- [ ] It sends no message content to analytics or error reports
- [ ] Its interface text is in the translation files
