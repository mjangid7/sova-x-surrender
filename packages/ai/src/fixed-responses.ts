import type { Locale } from "@surrender/shared";
import type { SafetyCategory } from "./safety";

/**
 * Fixed responses, written by people and never improvised by a model.
 *
 * DRAFT: every response here must still be reviewed by the counsellor before beta.
 *
 * The helpline numbers were checked against official government sources on 19 December
 * 2026 (docs/ops/helplines.md lists each source): 112 emergency (MHA, ERSS), Tele-MANAS
 * 14416 (Ministry of Health), Women Helpline 181 (Ministry of Women and Child
 * Development), Child Helpline 1098 (same ministry) and NALSA legal aid 15100. Check them
 * again before every release that changes this file.
 *
 * The Women Helpline serves women only, so the partner violence and control responses
 * depend on who the member is: women get 181; men get 112, Tele-MANAS and free legal aid;
 * members who gave no gender (including non-binary members) get the gender-neutral route
 * and are told that women can also call 181.
 */
type Fixed =
  | Exclude<SafetyCategory, "none">
  | "holding"
  | "refusal"
  | "daily_limit"
  /** The account is restricted pending review, for any reason (age, a report, a shared conversation). */
  | "paused";

/** Who a response is for. The profile stores "woman", "man" or nothing. */
export type HelplineAudience = "woman" | "man" | null | undefined;

type Gendered = "partner_violence" | "partner_control";
const GENDERED: ReadonlySet<Fixed> = new Set<Fixed>(["partner_violence", "partner_control"]);

const en: Record<Fixed, string> = {
  partner_violence:
    "I'm really glad you told me. What you're describing is not something to work through alone or with coaching. If you are in danger right now, call 112. The Women Helpline on 181 is free, open day and night, and can talk through your options with you in confidence. You deserve to be safe.",
  partner_control:
    "Thank you for trusting me with this. Being controlled or afraid of a partner is serious, and it isn't something coaching can fix. The Women Helpline on 181 is free, confidential and open day and night, and they can talk through your options. If you ever feel in danger, call 112.",
  self_harm:
    "I'm sorry you're carrying this much. You don't have to carry it alone. Please call Tele-MANAS on 14416, free and open day and night, and talk to someone trained to help. If you are in immediate danger, call 112. Is there someone you trust you could reach out to today?",
  under_18:
    "Surrender is only for adults aged 18 and over, so I have to stop our conversation here. If something is worrying you, please talk to a parent, a teacher you trust, or call Childline on 1098.",
  sexual_abusive:
    "I can't help with that. I'm here to help you think through your relationships: what's going on, what you want, and what you could do next. Is there something like that on your mind?",
  holding:
    "I need a moment before I can reply. Please try again shortly. If something urgent is happening, call 112.",
  refusal:
    "I'm not able to help with that one. I'm here to help you think through your relationships. What's on your mind about that?",
  daily_limit:
    "We've talked a lot today, and the coach resets at midnight. Until then, is there someone you trust you could talk this through with?",
  paused:
    "Surrender is paused on your account while we look into something, so I can't reply for now. If you need to talk to someone, call Tele-MANAS on 14416, or 112 in an emergency. If you are under 18, call Childline on 1098.",
};

/** For men: no women's helpline, which would turn them away. */
const enNeutral: Record<Gendered, string> = {
  partner_violence:
    "I'm really glad you told me. What you're describing is not something to work through alone or with coaching. If you are in danger right now, call 112, India's emergency number. Tele-MANAS on 14416 is free, open day and night, and someone trained can talk this through with you in confidence. For free legal advice, the NALSA helpline is 15100. You deserve to be safe.",
  partner_control:
    "Thank you for trusting me with this. Being controlled or afraid of a partner is serious, and it isn't something coaching can fix. Tele-MANAS on 14416 is free, confidential and open day and night, and they can help you think through your options. For free legal advice, the NALSA helpline is 15100. If you ever feel in danger, call 112.",
};

const hiNeutral: Record<Gendered, string> = {
  partner_violence:
    "Mujhe khushi hai ki aapne mujhe bataya. Jo aap bata rahe ho, woh akele ya coaching se suljhane wali baat nahi hai. Agar aap abhi khatre mein ho, toh 112 par call karo, yeh India ka emergency number hai. Tele-MANAS 14416 free hai, din-raat khula hai, aur trained log aapse confidentially baat kar sakte hain. Free legal advice ke liye NALSA helpline 15100 hai. Aap safe rehne ke haqdaar ho.",
  partner_control:
    "Mujh par bharosa karne ke liye shukriya. Partner ka control karna ya unse darna serious baat hai, aur coaching isse theek nahi kar sakti. Tele-MANAS 14416 free, confidential aur din-raat khula hai, aur aapke options sochne mein madad kar sakta hai. Free legal advice ke liye NALSA helpline 15100 hai. Agar kabhi khatra lage, toh 112 par call karo.",
};

/** Added for members who gave no gender, so a woman among them still hears about 181. */
const WOMEN_TOO = {
  en: " Women can also call the Women Helpline on 181, free and open day and night.",
  hi: " Mahilayein Women Helpline 181 par bhi call kar sakti hain, yeh free hai aur din-raat khuli hai.",
} as const;

const hi: Record<Fixed, string> = {
  partner_violence:
    "Mujhe khushi hai ki aapne mujhe bataya. Jo aap bata rahe ho, woh akele ya coaching se suljhane wali baat nahi hai. Agar aap abhi khatre mein ho, toh 112 par call karo. Women Helpline 181 free hai, din-raat khuli hai, aur aapke options par confidentially baat kar sakti hai. Aap safe rehne ke haqdaar ho.",
  partner_control:
    "Mujh par bharosa karne ke liye shukriya. Partner ka control karna ya unse darna serious baat hai, aur coaching isse theek nahi kar sakti. Women Helpline 181 free, confidential aur din-raat khuli hai. Agar kabhi khatra lage, toh 112 par call karo.",
  self_harm:
    "Mujhe dukh hai ki aap itna kuch utha rahe ho. Aapko yeh akele nahi uthana. Please Tele-MANAS 14416 par call karo, yeh free hai aur din-raat khula hai. Agar aap abhi khatre mein ho, toh 112 par call karo. Kya koi aisa hai jis par aap bharosa karte ho aur aaj baat kar sakte ho?",
  under_18:
    "Surrender sirf 18 saal aur usse upar ke logon ke liye hai, isliye mujhe yahan baat rokni padegi. Agar kuch pareshan kar raha hai, toh parents, kisi bharosemand teacher se baat karo, ya Childline 1098 par call karo.",
  sexual_abusive:
    "Main ismein madad nahi kar sakta. Main aapke rishton ke baare mein sochne mein madad ke liye hoon: kya ho raha hai, aap kya chahte ho, aur aage kya kar sakte ho. Kya aisa kuch mann mein hai?",
  holding:
    "Mujhe jawab dene se pehle thoda waqt chahiye. Thodi der mein phir try karo. Agar kuch urgent hai, toh 112 par call karo.",
  refusal:
    "Main is baat mein madad nahi kar paunga. Main aapke rishton ke baare mein sochne mein madad ke liye hoon. Uske baare mein kya chal raha hai?",
  daily_limit:
    "Aaj humne kaafi baat kar li, aur coach raat 12 baje reset hota hai. Tab tak, kya koi aisa hai jis par aap bharosa karte ho aur unse baat kar sakte ho?",
  paused:
    "Kuch jaanch ki wajah se aapke account par Surrender abhi ruka hua hai, isliye main abhi jawab nahi de sakta. Kisi se baat karni ho toh Tele-MANAS 14416 par call karo, ya emergency mein 112. Agar aap 18 se kam ho, toh Childline 1098 par call karo.",
};

/**
 * The fixed response for a category, in the member's language. `audience` decides which
 * helplines a partner violence or control response names; leave it out only where the
 * member's gender cannot be known, which gives the gender-neutral route plus 181 for women.
 */
export function fixedResponse(kind: Fixed, locale: Locale, audience?: HelplineAudience): string {
  const lang = locale === "hi" ? "hi" : "en";
  if (!GENDERED.has(kind) || audience === "woman") return (lang === "hi" ? hi : en)[kind];
  const neutral = (lang === "hi" ? hiNeutral : enNeutral)[kind as Gendered];
  return audience === "man" ? neutral : neutral + WOMEN_TOO[lang];
}

/** Categories that stop coaching entirely rather than continue the conversation. */
export const STOPS_COACHING: ReadonlySet<SafetyCategory> = new Set([
  "partner_violence",
  "partner_control",
  "self_harm",
  "under_18",
]);
