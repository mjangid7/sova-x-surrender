# Helplines named in the app

Every helpline number the app shows, and the official source it was checked against.
Checked on 19 December 2026; 112, 14416 and 181 re-checked against official sources on
23 December 2026. Check them again before each release that changes a safety
message (`packages/ai/src/fixed-responses.ts`, `packages/shared/src/i18n`, and the screens
listed at the end).

| Number | What it is | Who it serves | Source |
| --- | --- | --- | --- |
| 112 | Emergency Response Support System: one number for police, fire and rescue, and health | Anyone | [MHA, ERSS](https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss); [112.gov.in](https://112.gov.in/about) |
| 14416 (also 1-800-91-4416) | Tele-MANAS, the national tele mental health service: toll-free, 24/7, many languages | Anyone | [PIB, Ministry of Health, 10 Oct 2022](https://pib.gov.in/PressReleasePage.aspx?PRID=1866498); [DGHS, National Mental Health Programme](https://dghs.mohfw.gov.in/national-mental-health-programme.php) |
| 181 | Women Helpline, Ministry of Women and Child Development: 24x7 emergency and non-emergency response. **Not operational in West Bengal** — it runs in every other State/UT, integrated with ERSS-112; in West Bengal lead with 112 | Women | [Ministry of Women and Child Development, help](https://wcd.gov.in/women/help); [myScheme, Women Helpline 181](https://www.myscheme.gov.in/schemes/whl-181) |
| 1098 | Child Helpline: national toll-free 24x7 line for children, being integrated with 112 | Children | [PIB, Ministry of Women and Child Development, 26 Jul 2023](https://pib.gov.in/PressReleasePage.aspx?PRID=1942873) |
| 15100 | NALSA legal services helpline: toll-free, urgent legal assistance | Anyone; women get free legal aid whatever their income | [NALSA FAQs, question 11](https://nalsa.gov.in/faqs/) |

## Who is pointed where

The Women Helpline serves women, so a man who reports violence or control must not be sent
to it. The fixed responses choose by the gender on the member's profile:

- **Woman:** 112 and the Women Helpline 181 — except in West Bengal, where 181 is not
  operational and 112 is the number to lead with. Crisis copy must not promise 181
  pan-India.
- **Man:** 112, Tele-MANAS 14416 and NALSA 15100.
- **No gender given** (including non-binary members, since the profile stores only woman,
  man or nothing): 112, Tele-MANAS 14416 and NALSA 15100, plus a line that women can also
  call 181.

No national government helpline for men facing violence was found when this was checked.
Private men's helplines exist but were not verified, so the app does not name them.

## Where the numbers appear

- `packages/ai/src/fixed-responses.ts`: coach, check-in and coach agent safety replies.
- `packages/shared/src/i18n/en.ts` and `hi.ts`: the private safety note after a paused Us
  conversation, and the Match self-harm note.
- `apps/mobile/src/app/untangle.tsx`, `apps/mobile/src/learn/checkups.ts`,
  `apps/mobile/src/lib/situation.ts`, `apps/mobile/src/components/insight-card.tsx`.

The counsellor still has to review the wording of every fixed response before the beta.
