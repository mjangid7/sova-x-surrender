import type { Prop } from "@/components/kit";
import type { IconName } from "@/components/icons";
import {
  citeSources,
  engine,
  engineStory,
  type Advice,
  type Stage,
  type Story as EngineStory,
  type Topic,
} from "@surrender/shared/engine";
import { at } from "../lib/at";

/**
 * Coach › Learn: short stories about ordinary Indian couples, each followed by what was
 * really going on underneath and a chance to practise the better response out loud.
 * The ideas come from published relationship research (mainly John Gottman's), named in
 * each lesson; the couples and their stories are made up.
 */

export type TrackId = "talk" | "money" | "family" | "home" | "intimacy" | "trust";

export interface Track {
  id: TrackId;
  name: string;
  color: string;
  icon: IconName;
  blurb: string;
}

export const tracks: Track[] = [
  { id: "talk", name: "Talk", color: "#E8998D", icon: "chat", blurb: "Fights, silence and repair" },
  {
    id: "money",
    name: "Money",
    color: "#D4AF37",
    icon: "wallet",
    blurb: "Salaries, spending, saving",
  },
  {
    id: "family",
    name: "Family",
    color: "#7CC6A6",
    icon: "family",
    blurb: "Parents, in-laws, festivals",
  },
  { id: "home", name: "Home load", color: "#9FB4F0", icon: "home", blurb: "Who carries what" },
  {
    id: "intimacy",
    name: "Intimacy",
    color: "#E8998D",
    icon: "heart",
    blurb: "Desire, touch, closeness",
  },
  {
    id: "trust",
    name: "Trust",
    color: "#D4AF37",
    icon: "shield",
    blurb: "Promises, privacy, repair",
  },
];

export interface StoryLine {
  who: string;
  text: string;
  /** Left is the first person named in the couple, right the second. */
  side: "left" | "right";
}

export interface StoryFrame {
  kicker: string;
  caption: string;
  lines?: StoryLine[];
  prop?: Prop;
  mood?: "close" | "apart";
  third?: boolean;
}

export interface Story {
  id: string;
  track: TrackId;
  title: string;
  hook: string;
  couple: [string, string];
  frames: StoryFrame[];
  lesson: {
    /** What was said on the surface. */
    heard: string;
    /** What it meant underneath. */
    meant: string;
    title: string;
    insight: string;
    fact?: { value: string; text: string; value2?: string; text2?: string };
    source?: string;
    /** One thing to try this week. */
    tryThis: string;
  };
  practice: {
    /** The coach plays this person. */
    as: string;
    line: string;
    skill: string;
    tip: string;
  };
  /** Stories from the life-stage engine carry a "what to do" plan and who they're for. */
  guide?: Advice;
  forStages?: Stage[];
  ages?: [number, number];
}

const L = "left" as const;
const R = "right" as const;

export const stories: Story[] = [
  // Talk
  {
    id: "phone-at-dinner",
    track: "talk",
    title: "The phone at dinner",
    hook: "Why small moments decide big ones",
    couple: ["Riya", "Kabir"],
    frames: [
      {
        kicker: "Thursday, 9:40 pm",
        caption: "Riya made Kabir's favourite rajma. His phone buzzes. The work group again.",
        prop: "phone",
      },
      {
        kicker: "She reaches out",
        caption: "She has been waiting all day to ask him something.",
        prop: "phone",
        lines: [
          { who: "Riya", text: "Remember Goa? Should we book it for March?", side: L },
          { who: "Kabir, eyes on the phone", text: "Hmm. One sec.", side: R },
        ],
      },
      {
        kicker: "She pulls back",
        caption: "She goes quiet. He thinks it is about the phone.",
        mood: "apart",
        lines: [
          { who: "Riya", text: "Forget it.", side: L },
          { who: "Kabir", text: "What? I'm right here.", side: R },
        ],
      },
      {
        kicker: "Two weeks later",
        caption: "They have a big fight about the trip. Neither knows it started at this dinner.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "Forget it.",
      meant: "I miss you. Am I still important to you?",
      title: "Goa was a bid for connection",
      insight:
        "A bid is a small reach for attention. How you answer matters more than what it was about.",
      fact: {
        value: "86%",
        text: "of bids answered by couples still together six years on",
        value2: "33%",
        text2: "by couples who had divorced",
      },
      source: "John Gottman's newlywed study, The Relationship Cure",
      tryThis:
        "When your partner starts a sentence, put the phone face down before they finish it.",
    },
    practice: {
      as: "Riya",
      line: "You're on your phone again. I was telling you about Goa.",
      skill: "Turn toward",
      tip: "Put it down, then ask one question about what they said.",
    },
  },
  {
    id: "you-never-listen",
    track: "talk",
    title: "“You never listen”",
    hook: "The first three minutes decide the fight",
    couple: ["Priya", "Sameer"],
    frames: [
      {
        kicker: "Sunday morning",
        caption: "Sameer forgot to pay the electricity bill. Again. Priya found the red notice.",
        prop: "money",
      },
      {
        kicker: "How she opens",
        caption: "She has been holding it in since Friday.",
        lines: [
          {
            who: "Priya",
            text: "You never listen. I have told you ten times. You just don't care.",
            side: L,
          },
        ],
      },
      {
        kicker: "How he answers",
        caption: "He hears an attack, so he defends.",
        mood: "apart",
        lines: [
          {
            who: "Sameer",
            text: "Ten times? You forgot my mother's birthday, so let's not.",
            side: R,
          },
        ],
      },
      {
        kicker: "An hour later",
        caption: "They are arguing about his mother. The bill is still unpaid.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "You never listen. You don't care.",
      meant: "I feel alone carrying the bills. I need you with me on this.",
      title: "A harsh start ends badly",
      insight:
        "Start with what you feel and need, not with what is wrong with them. A soft start keeps the other person in the room.",
      fact: {
        value: "96%",
        text: "of the time, the first three minutes predict how a talk will end",
      },
      source: "John Gottman, The Seven Principles for Making Marriage Work",
      tryThis: "Open your next complaint with “I feel … about … and I need …”.",
    },
    practice: {
      as: "Sameer",
      line: "What now? I just woke up.",
      skill: "Soft start",
      tip: "Say what you feel and one thing you need. Leave out “never” and “always”.",
    },
  },
  {
    id: "silent-treatment",
    track: "talk",
    title: "The silent treatment",
    hook: "When one of you shuts down",
    couple: ["Ananya", "Rohan"],
    frames: [
      {
        kicker: "Late at night",
        caption:
          "The argument about his late nights has gone round three times. Ananya's voice is rising.",
        mood: "apart",
      },
      {
        kicker: "He goes blank",
        caption: "Rohan stares at the TV. His heart is racing, though he looks calm.",
        prop: "tv",
        mood: "apart",
        lines: [{ who: "Ananya", text: "Say something! Anything!", side: L }],
      },
      {
        kicker: "She hears rejection",
        caption:
          "To her, his silence means she doesn't matter. To him, it is the only way to stop exploding.",
        mood: "apart",
        lines: [{ who: "Rohan", text: "…", side: R }],
      },
      {
        kicker: "Next morning",
        caption: "Both slept badly. Both feel unseen. Nothing was solved.",
      },
    ],
    lesson: {
      heard: "…",
      meant: "I'm overwhelmed. I can't think right now.",
      title: "He was flooded, not cold",
      insight:
        "When the body is flooded, the thinking brain goes offline. Take a real break, say when you'll be back, and come back.",
      fact: { value: "20 min", text: "is the shortest break that lets a racing heart settle" },
      source: "John Gottman, research on physiological flooding",
      tryThis: "Agree a break word. Whoever says it names a time to return, and keeps it.",
    },
    practice: {
      as: "Ananya",
      line: "Why are you just sitting there? Say something!",
      skill: "Ask for a break",
      tip: "Say you're overwhelmed, ask for twenty minutes, and promise to come back.",
    },
  },
  {
    id: "eye-roll",
    track: "talk",
    title: "The eye roll",
    hook: "The habit that predicts divorce",
    couple: ["Meghna", "Vikram"],
    frames: [
      {
        kicker: "At a friend's party",
        caption:
          "Vikram is telling the story of their honeymoon. Meghna has heard it twenty times.",
      },
      {
        kicker: "In front of everyone",
        caption: "She rolls her eyes and laughs.",
        lines: [
          { who: "Meghna", text: "Here he goes. Mr Adventure, who got lost in Munnar.", side: L },
        ],
      },
      {
        kicker: "In the car",
        caption: "He is silent the whole drive home.",
        prop: "car",
        mood: "apart",
      },
      {
        kicker: "At home",
        caption: "She thinks it was a joke. He thinks she looks down on him.",
        mood: "apart",
        lines: [{ who: "Vikram", text: "Do you even respect me?", side: R }],
      },
    ],
    lesson: {
      heard: "It was just a joke.",
      meant: "I feel superior to you.",
      title: "Contempt is the strongest warning sign",
      insight:
        "Mockery, sneers and eye rolls tell your partner you look down on them. The antidote is a habit of noticing what you admire, out loud.",
      source: "John Gottman's research on the four horsemen",
      tryThis: "Tell your partner one thing you respect about them, today, in front of someone.",
    },
    practice: {
      as: "Vikram",
      line: "Do you even respect me? You laughed at me in front of everyone.",
      skill: "Own it",
      tip: "Don't explain the joke. Say what you did, that it hurt, and one thing you admire.",
    },
  },
  {
    id: "fine",
    track: "talk",
    title: "“Fine.”",
    hook: "Making up after it goes wrong",
    couple: ["Tara", "Dev"],
    frames: [
      {
        kicker: "After the fight",
        caption: "They argued about his friends staying the weekend. It got loud.",
        mood: "apart",
      },
      {
        kicker: "He tries",
        caption: "An hour later Dev makes two cups of chai and brings one over.",
        prop: "tea",
        lines: [{ who: "Dev", text: "Chai? I made it the way you like it.", side: R }],
      },
      {
        kicker: "She refuses",
        caption: "Tara is still hurt. She doesn't look up.",
        prop: "tea",
        mood: "apart",
        lines: [{ who: "Tara", text: "Fine. Keep it there.", side: L }],
      },
      { kicker: "The chai goes cold", caption: "So does the evening. He stops trying." },
    ],
    lesson: {
      heard: "Chai?",
      meant: "I'm sorry. Can we be okay again?",
      title: "The chai was a repair attempt",
      insight:
        "Couples who last aren't the ones who never fight. They're the ones who notice and accept each other's small attempts to make up.",
      source: "John Gottman on repair attempts",
      tryThis:
        "Next time your partner makes a small peace offering, accept it, even if you need to talk later.",
    },
    practice: {
      as: "Dev",
      line: "I made chai. Can we sit for a minute?",
      skill: "Accept a repair",
      tip: "Take the chai. Say you're still hurt and that you want to talk later, together.",
    },
  },
  {
    id: "same-fight",
    track: "talk",
    title: "The same fight again",
    hook: "Some problems never go away, and that's okay",
    couple: ["Ishita", "Karan"],
    frames: [
      {
        kicker: "Year one",
        caption: "Karan is always late. Ishita is always early. They fight before every wedding.",
        prop: "car",
      },
      {
        kicker: "Year four",
        caption: "Same fight, different wedding. Word for word.",
        prop: "car",
        mood: "apart",
      },
      {
        kicker: "This time",
        caption: "Ishita tries something new.",
        lines: [
          {
            who: "Ishita",
            text: "What does being early mean to me? It means I'm safe. What does late mean to you?",
            side: L,
          },
          {
            who: "Karan",
            text: "Hm. Late means I'm not being rushed. I hate feeling rushed.",
            side: R,
          },
        ],
      },
      {
        kicker: "They laugh",
        caption:
          "They agree: she goes ahead, he arrives within twenty minutes. No more fights at the door.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "You're always late.",
      meant: "Being on time makes me feel safe and respected.",
      title: "Most fights are about differences that stay",
      insight:
        "Stop trying to win a fight that can't be won. Understand what the difference means to each of you, then work around it with humour.",
      fact: {
        value: "69%",
        text: "of couples' conflicts are about lasting differences, not solvable problems",
      },
      source: "John Gottman, The Seven Principles for Making Marriage Work",
      tryThis: "Pick your most repeated fight. Ask your partner what their side means to them.",
    },
    practice: {
      as: "Karan",
      line: "Here we go again with the time thing.",
      skill: "Get curious",
      tip: "Don't argue the facts. Ask what being late, or early, means to them.",
    },
  },

  // Money
  {
    id: "salary-text",
    track: "money",
    title: "The salary text",
    hook: "When money goes quiet",
    couple: ["Neha", "Aman"],
    frames: [
      {
        kicker: "Payday",
        caption: "Aman's salary SMS pops up on the shared iPad. It's lower than Neha expected.",
        prop: "money",
      },
      {
        kicker: "She asks",
        caption: "She keeps her voice light.",
        prop: "money",
        lines: [
          { who: "Neha", text: "Your salary came in lower?", side: L },
          { who: "Aman", text: "Bonus got cut. I didn't want to worry you.", side: R },
        ],
      },
      {
        kicker: "What she hears",
        caption: "Not the cut. The secret.",
        mood: "apart",
        lines: [{ who: "Neha", text: "What else don't I know?", side: L }],
      },
      {
        kicker: "The real cost",
        caption: "The money they could manage. The silence was harder.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "I didn't want to worry you.",
      meant: "I was ashamed and scared of looking like I'd failed.",
      title: "Hidden money breaks trust faster than less money",
      insight:
        "Couples can handle bad news together. What they struggle with is finding out late. Share early, especially when it's embarrassing.",
      tryThis:
        "Agree one monthly “money date”: both salaries, all spends, no judgement, twenty minutes.",
    },
    practice: {
      as: "Neha",
      line: "Why didn't you tell me about the bonus?",
      skill: "Come clean",
      tip: "Say what you felt (ashamed, scared), not just what happened. Then invite her in.",
    },
  },
  {
    id: "sending-home",
    track: "money",
    title: "Sending money home",
    hook: "Supporting parents without resentment",
    couple: ["Sana", "Imran"],
    frames: [
      {
        kicker: "Every month",
        caption: "Imran sends ₹15,000 to his parents in Lucknow. Sana found out from his sister.",
        prop: "money",
      },
      {
        kicker: "She's not against it",
        caption: "She sends money to her own mother too.",
        lines: [
          { who: "Sana", text: "I'm not angry you send it. I'm angry I wasn't asked.", side: L },
        ],
      },
      {
        kicker: "He feels judged",
        caption: "To him it is duty, not a choice.",
        mood: "apart",
        lines: [{ who: "Imran", text: "They're my parents. Should I ask permission?", side: R }],
      },
      {
        kicker: "The fix",
        caption:
          "They make one family-support line in the budget, both sets of parents, decided together.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Should I ask permission?",
      meant: "Please don't make me choose between you and my parents.",
      title: "It was never about the ₹15,000",
      insight:
        "Supporting parents is a value you can share. Doing it in secret turns it into a betrayal. Decide the amount together, then neither has to defend it.",
      tryThis: "Write down what each of you sends home now. Agree a total you're both proud of.",
    },
    practice: {
      as: "Sana",
      line: "Why did I have to hear it from your sister?",
      skill: "Hear the hurt",
      tip: "Don't defend your parents. Acknowledge she was left out, then plan together.",
    },
  },
  {
    id: "the-phone-buy",
    track: "money",
    title: "The ₹90,000 phone",
    hook: "Spender meets saver",
    couple: ["Divya", "Rahul"],
    frames: [
      {
        kicker: "Saturday",
        caption: "Divya comes home with the newest phone. Rahul does the maths in his head.",
        prop: "phone",
      },
      {
        kicker: "He explodes",
        caption: "They're saving for a flat.",
        mood: "apart",
        lines: [{ who: "Rahul", text: "Ninety thousand? Are you serious?", side: R }],
      },
      {
        kicker: "She explains",
        caption: "Her old phone died at a client meeting. She was mortified.",
        lines: [{ who: "Divya", text: "I work hard. I'm allowed one nice thing.", side: L }],
      },
      {
        kicker: "What's underneath",
        caption: "For him, money is safety. For her, it's freedom. Both are fair.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Are you serious?",
      meant: "I'm scared we won't get our home.",
      title: "Money fights are about what money means",
      insight:
        "One of you saves to feel safe, the other spends to feel free. Name the meaning, then give each a little of what they need: a fun budget and a savings goal.",
      tryThis: "Each of you finish the sentence “Money, to me, means …”. Compare.",
    },
    practice: {
      as: "Rahul",
      line: "Ninety thousand rupees on a phone? We're saving for a flat!",
      skill: "Name the fear",
      tip: "Before defending the phone, say what you think he's worried about.",
    },
  },
  {
    id: "who-pays",
    track: "money",
    title: "Who pays for dinner?",
    hook: "Fair isn't always fifty-fifty",
    couple: ["Pooja", "Farhan"],
    frames: [
      {
        kicker: "Their first year",
        caption: "Pooja earns twice what Farhan does. They split everything half and half.",
        prop: "food",
      },
      {
        kicker: "Month end",
        caption: "Farhan is broke by the 20th. He stops suggesting dinners out.",
        mood: "apart",
        lines: [{ who: "Pooja", text: "Why don't we go out anymore?", side: L }],
      },
      {
        kicker: "He admits it",
        caption: "It took him weeks to say.",
        lines: [{ who: "Farhan", text: "Half of everything is most of my salary.", side: R }],
      },
      {
        kicker: "New rule",
        caption:
          "They pay shared costs in proportion to income. He suggests dinner that same week.",
        prop: "food",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Why don't we go out?",
      meant: "I miss us. Did I do something?",
      title: "Equal and fair are different",
      insight:
        "With different incomes, splitting by percentage keeps both of you able to say yes to life together.",
      tryThis:
        "Add up your shared costs. Try splitting them by each person's share of total income.",
    },
    practice: {
      as: "Pooja",
      line: "You never want to go out anymore. Is something wrong?",
      skill: "Say the hard thing",
      tip: "Tell the real reason plainly, and suggest a fix together.",
    },
  },
  {
    id: "cousin-loan",
    track: "money",
    title: "The loan to a cousin",
    hook: "Big decisions need two yeses",
    couple: ["Aditi", "Varun"],
    frames: [
      {
        kicker: "A phone call",
        caption: "Varun's cousin needs ₹2 lakh for a business. Varun says yes on the spot.",
        prop: "phone",
      },
      {
        kicker: "Aditi finds out",
        caption: "From the bank alert.",
        prop: "money",
        mood: "apart",
        lines: [{ who: "Aditi", text: "Two lakh? Without a single word to me?", side: L }],
      },
      {
        kicker: "His side",
        caption: "In his family, you don't say no to blood.",
        lines: [
          {
            who: "Varun",
            text: "He'd have been humiliated if I'd said let me check with my wife.",
            side: R,
          },
        ],
      },
      {
        kicker: "Their rule now",
        caption: "Anything over ₹25,000 waits a day and needs both yeses. Cousins included.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "He'd have been humiliated.",
      meant: "I was protecting my pride in front of my family.",
      title: "Agree a number before you need it",
      insight:
        "Decide together the amount above which neither spends or lends alone. Then “let me talk to my wife” becomes your family's rule, not a weakness.",
      tryThis: "Agree your number tonight. Write it down.",
    },
    practice: {
      as: "Aditi",
      line: "You gave away two lakh without asking me.",
      skill: "Repair and rule",
      tip: "Own it without blaming your cousin, then propose a limit for the future.",
    },
  },
  {
    id: "saving-for-what",
    track: "money",
    title: "Saving for what?",
    hook: "Money works better with a dream",
    couple: ["Nisha", "Sid"],
    frames: [
      {
        kicker: "Every month",
        caption: "They save. Neither is sure what for. It feels like a chore.",
        prop: "money",
      },
      {
        kicker: "One evening",
        caption: "Nisha asks a different question.",
        lines: [
          {
            who: "Nisha",
            text: "If money weren't a worry, where would we be in ten years?",
            side: L,
          },
        ],
      },
      {
        kicker: "Sid surprises her",
        caption: "He's never said this before.",
        lines: [
          {
            who: "Sid",
            text: "A small house in the hills. A garden. You painting again.",
            side: R,
          },
        ],
      },
      {
        kicker: "Now",
        caption: "Their savings account is called “Hills”. Saving feels like building.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "We should save more.",
      meant: "I want us to be building something together.",
      title: "Share the dream behind the budget",
      insight:
        "Budgets work when they serve a shared dream. Talk about the life first, then the numbers.",
      tryThis: "Ask the ten-years question. Name your savings after the answer.",
    },
    practice: {
      as: "Sid",
      line: "We should cut spending again this month.",
      skill: "Dream first",
      tip: "Ask what the saving is for, and share a dream of your own.",
    },
  },

  // Family
  {
    id: "who-decided-diwali",
    track: "family",
    title: "Who decided Diwali?",
    hook: "Your couple comes before both families",
    couple: ["Kavya", "Arnav"],
    frames: [
      {
        kicker: "October",
        caption: "Arnav's mother calls. Diwali in Jaipur, as always. Arnav says “of course”.",
        prop: "phone",
      },
      {
        kicker: "Kavya hears it",
        caption: "Her parents had asked them to come to Pune this year.",
        mood: "apart",
        lines: [{ who: "Kavya", text: "So it's decided? Just like that?", side: L }],
      },
      {
        kicker: "He's confused",
        caption: "It's always been Jaipur.",
        lines: [{ who: "Arnav", text: "It's Diwali. Everyone comes home.", side: R }],
      },
      { kicker: "The real question", caption: "Whose home is “home” now?", mood: "apart" },
    ],
    lesson: {
      heard: "It's always been Jaipur.",
      meant: "I didn't notice I was still deciding as a son, not a husband.",
      title: "Decide as a couple, then tell the families",
      insight:
        "The healthiest couples talk first, agree, and then present one answer. Each partner explains it to their own parents.",
      tryThis:
        "Before replying to any family invite, say “Let me check with my partner” and mean it.",
    },
    practice: {
      as: "Arnav's mother",
      line: "So you'll both come for Diwali, na? Everyone's expecting you.",
      skill: "Couple first",
      tip: "Warmly say you'll decide together and call back. No promises on the spot.",
    },
  },
  {
    id: "mummys-call",
    track: "family",
    title: "Mummy's call at dinner",
    hook: "Kind boundaries with parents",
    couple: ["Simran", "Yash"],
    frames: [
      {
        kicker: "Every night at 9",
        caption: "Yash's mother calls. He takes it at the table. For forty minutes.",
        prop: "phone",
      },
      {
        kicker: "Simran tries to say it",
        caption: "She doesn't want to sound like the villain.",
        lines: [{ who: "Simran", text: "Could you take her calls a bit later?", side: L }],
      },
      {
        kicker: "He bristles",
        caption: "He hears: choose me over your mother.",
        mood: "apart",
        lines: [
          {
            who: "Yash",
            text: "She's alone since Papa passed. What do you want me to do?",
            side: R,
          },
        ],
      },
      {
        kicker: "The middle path",
        caption: "He calls her at 8, on his walk home. Dinner is theirs.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "What do you want me to do?",
      meant: "I feel torn and guilty. Help me, don't make me choose.",
      title: "A boundary is a plan, not a wall",
      insight:
        "Boundaries work best when they protect both relationships. And each partner sets them with their own parents.",
      tryThis: "Name one family habit that bothers you, and propose a time or place, not a ban.",
    },
    practice: {
      as: "Yash",
      line: "She's alone. What do you want me to do, ignore her?",
      skill: "Both, not either",
      tip: "Show you care about his mother too, then suggest a specific time that works for all.",
    },
  },
  {
    id: "good-news",
    track: "family",
    title: "“When is the good news?”",
    hook: "Facing pressure as a team",
    couple: ["Lavanya", "Nikhil"],
    frames: [
      {
        kicker: "A family wedding",
        caption: "Third aunt today. Same question. Lavanya smiles until her face hurts.",
        third: true,
      },
      {
        kicker: "Nikhil jokes",
        caption: "He thinks he's helping.",
        third: true,
        lines: [{ who: "Nikhil", text: "Ask her, Masi! I'm ready.", side: R }],
      },
      {
        kicker: "In the car",
        caption: "She is furious.",
        prop: "car",
        mood: "apart",
        lines: [{ who: "Lavanya", text: "You made it my fault in front of everyone.", side: L }],
      },
      {
        kicker: "Their script now",
        caption: "One line, said by whoever is asked: “That's between us. How's your garden?”",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Ask her!",
      meant: "I didn't know how to handle it, so I passed it to you.",
      title: "Pressure lands on one of you. Answer as two",
      insight:
        "Agree a single line for nosy questions. Use it with warmth, then change the subject. No one stands alone.",
      tryThis: "Write your couple's line for the question you're asked most.",
    },
    practice: {
      as: "Masi",
      line: "Beta, it's been three years. When is the good news?",
      skill: "One line, warmly",
      tip: "Smile, say it's between the two of you, and ask about her.",
    },
  },
  {
    id: "kitchen-compare",
    track: "family",
    title: "The joint family kitchen",
    hook: "Standing with your partner",
    couple: ["Shruti", "Akash"],
    frames: [
      {
        kicker: "Living with his parents",
        caption: "Shruti made dal. Akash's mother tastes it at dinner.",
        prop: "food",
        third: true,
      },
      {
        kicker: "The comment",
        caption: "Said lightly. Heard heavily.",
        third: true,
        lines: [
          { who: "His mother", text: "Akash likes it with more ghee. I'll show you.", side: R },
        ],
      },
      {
        kicker: "He says nothing",
        caption: "Shruti waits for him to say anything. He keeps eating.",
        mood: "apart",
        third: true,
      },
      {
        kicker: "Later",
        caption: "In their room.",
        mood: "apart",
        lines: [{ who: "Shruti", text: "I needed you to say one word. Just one.", side: L }],
      },
    ],
    lesson: {
      heard: "I'll show you.",
      meant: "(To Shruti) You're not yet one of us.",
      title: "Silence takes a side",
      insight:
        "When your parent criticises your partner, a small, kind word for your partner protects your marriage without attacking your parent.",
      tryThis: "Next time, say something warm about your partner in front of your family.",
    },
    practice: {
      as: "Akash's mother",
      line: "Akash likes his dal with more ghee. Shruti will learn.",
      skill: "Stand with them",
      tip: "Stay respectful, and praise your partner. “I like it this way, Ma. She makes it well.”",
    },
  },
  {
    id: "papas-surgery",
    track: "family",
    title: "Papa's surgery",
    hook: "Caring for parents together",
    couple: ["Megha", "Sandeep"],
    frames: [
      {
        kicker: "A hard month",
        caption: "Megha's father needs heart surgery in Indore. She takes leave and goes alone.",
        prop: "suitcase",
      },
      {
        kicker: "On the phone",
        caption: "She's exhausted. He's trying to help from Mumbai.",
        prop: "phone",
        lines: [{ who: "Sandeep", text: "Tell me what to do and I'll do it.", side: R }],
      },
      {
        kicker: "She snaps",
        caption: "She has no energy left to make a list.",
        lines: [{ who: "Megha", text: "I don't want to manage you too!", side: L }],
      },
      {
        kicker: "He shows up",
        caption:
          "He books a ticket, takes the night shifts at the hospital, and handles the insurance forms.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Tell me what to do.",
      meant: "I want to help but I'm waiting for instructions.",
      title: "In a crisis, take something whole",
      insight:
        "“Tell me what to do” puts the planning on the person already drowning. Pick a whole job and own it, start to finish.",
      tryThis: "Ask yourself: what is one whole task I can take off my partner's plate this week?",
    },
    practice: {
      as: "Megha",
      line: "I'm so tired. Everything is falling on me.",
      skill: "Take a whole job",
      tip: "Don't ask what to do. Offer a specific task you'll own.",
    },
  },
  {
    id: "visiting-rota",
    track: "family",
    title: "Whose parents this weekend?",
    hook: "Fair time with both families",
    couple: ["Zoya", "Aryan"],
    frames: [
      {
        kicker: "Every weekend",
        caption: "Aryan's parents live ten minutes away. Zoya's are four hours away.",
        prop: "car",
      },
      {
        kicker: "Zoya counts",
        caption: "Last month: eight visits to his, zero to hers.",
        lines: [{ who: "Zoya", text: "When did we last see my parents?", side: L }],
      },
      {
        kicker: "Aryan didn't notice",
        caption: "Close by just meant easy.",
        lines: [{ who: "Aryan", text: "I didn't realise. That's not fair to you.", side: R }],
      },
      {
        kicker: "Their plan",
        caption:
          "One long weekend a month in Nashik. Shorter visits nearby. Both families feel seen.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "When did we last see my parents?",
      meant: "I miss my family, and I feel like my side counts less.",
      title: "Distance shouldn't decide who matters",
      insight:
        "Count time, not trips. Plan fairness on purpose, because convenience will always favour the nearer family.",
      tryThis: "Look at the last two months together. Plan the next two.",
    },
    practice: {
      as: "Zoya",
      line: "We've been to your parents' eight times this month. Mine, zero.",
      skill: "Acknowledge first",
      tip: "Before explaining, say plainly that it hasn't been fair.",
    },
  },

  // Home load
  {
    id: "dishes-midnight",
    track: "home",
    title: "Dishes at midnight",
    hook: "The work no one sees",
    couple: ["Shalini", "Gaurav"],
    frames: [
      {
        kicker: "11:50 pm",
        caption: "Shalini is still in the kitchen. Gaurav is watching cricket highlights.",
        prop: "tv",
        mood: "apart",
      },
      {
        kicker: "He offers",
        caption: "He means well.",
        lines: [{ who: "Gaurav", text: "You should've asked. I'd have helped.", side: R }],
      },
      {
        kicker: "She sighs",
        caption: "This makes it worse.",
        lines: [
          { who: "Shalini", text: "If I have to ask, I'm still the one in charge.", side: L },
        ],
      },
      {
        kicker: "The invisible part",
        caption: "Remembering, planning, noticing. That was the heavy part, and it was all hers.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "You should've asked.",
      meant: "I see the home as your job and me as your helper.",
      title: "Helping isn't the same as owning",
      insight:
        "Every chore has three parts: noticing, planning and doing. Owning a task means all three, without being reminded.",
      tryThis:
        "Pick one area (groceries, the kids' school, bills) and own it end to end for a month.",
    },
    practice: {
      as: "Shalini",
      line: "It's midnight and I'm still doing dishes.",
      skill: "Own, don't help",
      tip: "Don't say “ask me”. Offer to take one whole area, including remembering it.",
    },
  },
  {
    id: "i-helped",
    track: "home",
    title: "“But I helped!”",
    hook: "Why credit for chores backfires",
    couple: ["Kiran", "Manav"],
    frames: [
      {
        kicker: "Sunday",
        caption: "Manav vacuumed the living room. He tells Kiran three times.",
        mood: "close",
      },
      {
        kicker: "She bristles",
        caption: "She did six loads of laundry. No one mentioned it.",
        lines: [{ who: "Kiran", text: "Should I clap?", side: L }],
      },
      {
        kicker: "He's hurt",
        caption: "He wanted to be appreciated.",
        mood: "apart",
        lines: [{ who: "Manav", text: "I can never do anything right for you.", side: R }],
      },
      {
        kicker: "Both want the same thing",
        caption: "To be noticed. Neither was noticing the other.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "Should I clap?",
      meant: "I want my work seen too.",
      title: "Notice each other's work, both ways",
      insight:
        "“Help” makes housework one person's job. Thank each other for the work you each carry, every week.",
      tryThis:
        "Tonight, name three things your partner did this week that you usually don't mention.",
    },
    practice: {
      as: "Kiran",
      line: "Should I clap because you vacuumed once?",
      skill: "Thank first",
      tip: "Notice her work out loud before asking for credit.",
    },
  },
  {
    id: "maids-day-off",
    track: "home",
    title: "The maid's day off",
    hook: "Planning for the bad days",
    couple: ["Rhea", "Dhruv"],
    frames: [
      {
        kicker: "Monday, 7 am",
        caption: "The maid texts: not coming for a week. Both have office.",
        prop: "phone",
      },
      {
        kicker: "Who handles it?",
        caption: "They look at each other.",
        lines: [
          { who: "Dhruv", text: "I've got a 9 o'clock.", side: R },
          { who: "Rhea", text: "So do I.", side: L },
        ],
      },
      {
        kicker: "By default",
        caption: "Rhea handles it. Again. She is late. Again.",
        mood: "apart",
      },
      {
        kicker: "Their backup plan",
        caption:
          "A written list: who cooks, who cleans, who calls the agency, for any week like this.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "I've got a 9 o'clock.",
      meant: "My time matters more than yours.",
      title: "Decide the backup before you need it",
      insight:
        "When no one is assigned, the default lands on one person, usually the same one. Make the plan when you are calm.",
      tryThis: "Write your “bad week” plan: help off, child sick, guests arriving. Who does what.",
    },
    practice: {
      as: "Rhea",
      line: "Maid's off this week. I have a meeting too.",
      skill: "Split, don't default",
      tip: "Propose a concrete split, and offer to take the first day.",
    },
  },
  {
    id: "grocery-list",
    track: "home",
    title: "The grocery list",
    hook: "Thinking of it is work too",
    couple: ["Anjali", "Prateek"],
    frames: [
      {
        kicker: "Saturday",
        caption: "Prateek does the shopping. He's proud of it.",
        mood: "close",
      },
      {
        kicker: "But first",
        caption:
          "Anjali checks the fridge, plans the week's meals and writes the list. It takes her an hour.",
      },
      {
        kicker: "He comes back",
        caption: "With everything on the list, nothing more.",
        lines: [{ who: "Prateek", text: "There was no onion on the list.", side: R }],
      },
      {
        kicker: "The fix",
        caption:
          "Prateek owns food now: planning, list and buying. He learns about onions quickly.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "It wasn't on the list.",
      meant: "Thinking ahead is your job, not mine.",
      title: "Own the thinking, not just the doing",
      insight:
        "The person who plans carries a quiet load all week. Hand over whole tasks, including the thinking.",
      tryThis: "Ask your partner which task they'd love never to think about again. Take it.",
    },
    practice: {
      as: "Anjali",
      line: "Why is there no onion? It's basic!",
      skill: "Own the plan",
      tip: "Skip the defence. Offer to own meal planning, not just the shopping.",
    },
  },
  {
    id: "weekend-rest",
    track: "home",
    title: "Who gets to rest?",
    hook: "Free time is shared too",
    couple: ["Nandini", "Ravi"],
    frames: [
      {
        kicker: "Sunday",
        caption: "Ravi plays cricket with friends from 7 to 1. Every week.",
        mood: "apart",
      },
      {
        kicker: "Meanwhile",
        caption: "Nandini does the week's cooking, laundry and their son's homework.",
        prop: "baby",
      },
      {
        kicker: "She asks",
        caption: "Not to stop. Just once.",
        lines: [{ who: "Nandini", text: "When do I get a Sunday morning?", side: L }],
      },
      {
        kicker: "Now",
        caption: "Alternate Sundays. She goes to her pottery class. He does the cooking.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "When do I get a Sunday?",
      meant: "My rest matters as much as yours.",
      title: "Rest is part of fairness",
      insight:
        "Couples count chores but forget free time. Both of you need hours that are truly yours.",
      tryThis: "Compare how many free hours each of you had last week.",
    },
    practice: {
      as: "Nandini",
      line: "You get every Sunday morning. When do I get one?",
      skill: "Share the rest",
      tip: "Agree it's unfair, then offer a specific swap.",
    },
  },
  {
    id: "thank-obvious",
    track: "home",
    title: "Thank you for the obvious",
    hook: "Small thanks, big difference",
    couple: ["Mira", "Kunal"],
    frames: [
      {
        kicker: "Every morning",
        caption:
          "Kunal fills the water bottles, checks the gas and packs the tiffins. No one says a word.",
      },
      {
        kicker: "One day",
        caption: "Mira notices.",
        lines: [{ who: "Mira", text: "Thank you for the tiffins. I never say it.", side: L }],
      },
      {
        kicker: "He stops",
        caption: "He didn't expect how much it would mean.",
        mood: "close",
        lines: [{ who: "Kunal", text: "I didn't think you noticed.", side: R }],
      },
      {
        kicker: "Since then",
        caption: "One thank-you a day, for something ordinary. Their fights have softened.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Thank you for the tiffins.",
      meant: "I see you. What you do matters.",
      title: "Gratitude is fuel",
      insight:
        "Couples who regularly thank each other for everyday things feel more committed. It costs nothing and takes five seconds.",
      tryThis: "Every evening this week, thank your partner for one ordinary thing.",
    },
    practice: {
      as: "Kunal",
      line: "Tiffins are packed. Water bottles are full.",
      skill: "Say thanks",
      tip: "Thank them for something specific, and say why it helps you.",
    },
  },

  // Intimacy
  {
    id: "not-tonight",
    track: "intimacy",
    title: "Not tonight",
    hook: "Two kinds of desire",
    couple: ["Isha", "Vivek"],
    frames: [
      {
        kicker: "Late evening",
        caption: "Vivek reaches for Isha. She turns away. Third time this week.",
        mood: "apart",
      },
      {
        kicker: "He feels rejected",
        caption: "He wonders if she still wants him.",
        lines: [{ who: "Vivek", text: "Is it me?", side: R }],
      },
      {
        kicker: "She feels pressured",
        caption: "She does want him, just not out of nowhere.",
        lines: [
          { who: "Isha", text: "I need to feel close first. I can't just switch on.", side: L },
        ],
      },
      {
        kicker: "What changed",
        caption:
          "Evenings with time to talk, touch that doesn't need to lead anywhere. Desire followed.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Not tonight.",
      meant: "I need to feel close before I feel desire.",
      title: "Some desire is spontaneous, some responsive",
      insight:
        "For many people, desire appears after closeness begins, not before. That's normal. It means building the warm-up, not giving up.",
      source: "Emily Nagoski, Come As You Are",
      tryThis: "Plan one evening this week with closeness and no expectations.",
    },
    practice: {
      as: "Vivek",
      line: "Is it me? You never seem interested anymore.",
      skill: "Explain your need",
      tip: "Reassure first, then say what helps you feel close.",
    },
  },
  {
    id: "six-second-kiss",
    track: "intimacy",
    title: "The six-second kiss",
    hook: "A tiny ritual that adds up",
    couple: ["Roshni", "Abhay"],
    frames: [
      {
        kicker: "Every morning",
        caption: "A peck on the way out. Sometimes not even that.",
        mood: "apart",
      },
      {
        kicker: "They try something",
        caption: "A kiss that lasts six seconds. They feel silly. They laugh.",
        mood: "close",
      },
      {
        kicker: "A week later",
        caption: "Abhay notices a difference.",
        mood: "close",
        lines: [{ who: "Abhay", text: "It's like the day starts with us.", side: R }],
      },
      {
        kicker: "A month later",
        caption: "They still do it. Even on bad days. Especially on bad days.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "Bye, see you.",
      meant: "We're running on autopilot.",
      title: "Rituals keep closeness alive",
      insight:
        "A six-second kiss is long enough to feel something. Small, daily rituals of connection protect couples through busy years.",
      source: "John Gottman on rituals of connection",
      tryThis: "Try a six-second kiss, every goodbye and hello, for a week.",
    },
    practice: {
      as: "Abhay",
      line: "Running late! Bye!",
      skill: "Pause for a moment",
      tip: "Ask for a proper goodbye. Keep it light and warm.",
    },
  },
  {
    id: "after-baby",
    track: "intimacy",
    title: "After the baby",
    hook: "When you become parents",
    couple: ["Pallavi", "Saurabh"],
    frames: [
      {
        kicker: "Six months in",
        caption: "They haven't had a full night's sleep, or a full conversation.",
        prop: "baby",
      },
      {
        kicker: "He misses her",
        caption: "He says it clumsily.",
        prop: "baby",
        lines: [{ who: "Saurabh", text: "It's like I don't have a wife anymore.", side: R }],
      },
      {
        kicker: "She's crushed",
        caption: "She feels like she's failing everyone.",
        mood: "apart",
        lines: [{ who: "Pallavi", text: "I don't even have myself anymore.", side: L }],
      },
      {
        kicker: "What helped",
        caption: "Twenty minutes every night, baby asleep, phones away. Just them.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "I don't have a wife anymore.",
      meant: "I miss you, and I'm lonely.",
      title: "Say “I miss you”, not “you've changed”",
      insight:
        "New parents often lose each other in the work. Missing your partner is love. Say it as longing, not complaint.",
      tryThis: "Protect twenty minutes a night that are just for the two of you.",
    },
    practice: {
      as: "Pallavi",
      line: "I'm too tired for anything. I barely know who I am.",
      skill: "Offer, don't ask",
      tip: "Acknowledge her exhaustion, say you miss her, and offer something that gives her rest.",
    },
  },
  {
    id: "talk-about-it",
    track: "intimacy",
    title: "We never talk about it",
    hook: "Starting the conversation",
    couple: ["Saanvi", "Rishi"],
    frames: [
      {
        kicker: "Married four years",
        caption: "Neither has ever said what they'd like in bed. Too awkward.",
      },
      {
        kicker: "A game night",
        caption: "They play a question game with private answers.",
        lines: [{ who: "Rishi", text: "Wait, you'd like that too?", side: R }],
      },
      {
        kicker: "Relief",
        caption: "Saanvi laughs.",
        mood: "close",
        lines: [{ who: "Saanvi", text: "I didn't know how to bring it up.", side: L }],
      },
      {
        kicker: "Since then",
        caption: "They check in once a month. It's become fun, not frightening.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "(Nothing)",
      meant: "I'm scared you'll judge me.",
      title: "It's easier side by side",
      insight:
        "Talking about sex face to face can feel exposing. Start with games, private answers that reveal only matches, or talk while walking.",
      tryThis: "Play the matching game in Us › Play together this week.",
    },
    practice: {
      as: "Rishi",
      line: "Can we talk about… us? You know. In bed.",
      skill: "Make it safe",
      tip: "Thank them for raising it, and share one small thing you like.",
    },
  },
  {
    id: "feeling-unattractive",
    track: "intimacy",
    title: "Feeling unattractive",
    hook: "Reassurance that lands",
    couple: ["Bhavna", "Tushar"],
    frames: [
      {
        kicker: "Getting ready",
        caption: "Bhavna tries on three outfits. None fit like they used to.",
      },
      {
        kicker: "She sighs",
        caption: "She doesn't look at him.",
        lines: [{ who: "Bhavna", text: "I look awful.", side: L }],
      },
      {
        kicker: "He reassures",
        caption: "Too fast.",
        lines: [{ who: "Tushar", text: "You look fine! Let's go, we're late.", side: R }],
      },
      {
        kicker: "In the car",
        caption: "“Fine” and “late” were all she heard.",
        prop: "car",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "You look fine, let's go.",
      meant: "I'm not paying attention to how you feel.",
      title: "Slow down before you reassure",
      insight:
        "Quick reassurance feels like dismissal. Stop, look at your partner, and say something specific and true.",
      tryThis: "Tell your partner one specific thing you find attractive about them, today.",
    },
    practice: {
      as: "Bhavna",
      line: "I look awful in everything.",
      skill: "Slow, specific",
      tip: "Don't rush. Name a specific thing you love about how they look.",
    },
  },
  {
    id: "date-night",
    track: "intimacy",
    title: "The date night that wasn't",
    hook: "New things bring you closer",
    couple: ["Avni", "Harsh"],
    frames: [
      {
        kicker: "Friday",
        caption: "Dinner at the usual place. Same order. They both check their phones.",
        prop: "food",
      },
      {
        kicker: "On the way home",
        caption: "Avni says what they both feel.",
        prop: "car",
        lines: [{ who: "Avni", text: "We're like flatmates who eat out.", side: L }],
      },
      {
        kicker: "Harsh tries something",
        caption: "A pottery class neither of them is good at.",
        mood: "close",
        lines: [{ who: "Harsh", text: "Your pot looks like a shoe.", side: R }],
      },
      {
        kicker: "They laughed for an hour",
        caption: "Something new, together, felt like dating again.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "We're like flatmates.",
      meant: "I miss feeling excited about us.",
      title: "Novelty rekindles",
      insight:
        "Couples who try new, slightly challenging things together feel more connected than those who repeat pleasant routines.",
      source: "Arthur Aron's research on shared novel activities",
      tryThis: "Roll the date dice in Us and do whatever it lands on.",
    },
    practice: {
      as: "Avni",
      line: "Same restaurant again?",
      skill: "Suggest something new",
      tip: "Agree playfully, then suggest one new thing to try this week.",
    },
  },

  // Trust
  {
    id: "deleted-chat",
    track: "trust",
    title: "The deleted chat",
    hook: "Privacy versus secrecy",
    couple: ["Jasmine", "Arjit"],
    frames: [
      {
        kicker: "An accident",
        caption: "Jasmine picks up Arjit's phone to see a photo. A chat thread was cleared.",
        prop: "phone",
      },
      {
        kicker: "She asks",
        caption: "Trying to stay calm.",
        prop: "phone",
        lines: [{ who: "Jasmine", text: "Why did you delete your chat with Ritu?", side: L }],
      },
      {
        kicker: "He gets defensive",
        caption: "It was a gift plan for Jasmine's birthday.",
        mood: "apart",
        lines: [{ who: "Arjit", text: "Why are you checking my phone?", side: R }],
      },
      {
        kicker: "The cost",
        caption: "The truth was sweet. The defence made it sound guilty.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "Why are you checking my phone?",
      meant: "I feel accused, so I'm attacking back.",
      title: "Answer the worry, not the question",
      insight:
        "When your partner feels unsafe, defending yourself makes it worse. Answer openly, then talk about privacy when you're both calm.",
      tryThis: "Agree together what's private and what's open: phones, passwords, friendships.",
    },
    practice: {
      as: "Jasmine",
      line: "Why did you delete your chat with Ritu?",
      skill: "Open, not defensive",
      tip: "Answer the question plainly, then acknowledge the worry.",
    },
  },
  {
    id: "late-again",
    track: "trust",
    title: "Late again",
    hook: "Small promises build big trust",
    couple: ["Ritika", "Manish"],
    frames: [
      { kicker: "7 pm", caption: "Manish said he'd be home by 7. Dinner is ready.", prop: "food" },
      {
        kicker: "8:30 pm",
        caption: "No call. No message. Ritika eats alone.",
        prop: "phone",
        mood: "apart",
      },
      {
        kicker: "He walks in",
        caption: "Tired and surprised by the mood.",
        lines: [
          { who: "Manish", text: "It was work! What was I supposed to do?", side: R },
          { who: "Ritika", text: "Send one message.", side: L },
        ],
      },
      {
        kicker: "It's not about the hour",
        caption: "It's about whether his word means something.",
        mood: "apart",
      },
    ],
    lesson: {
      heard: "It was work!",
      meant: "I didn't think it mattered that much.",
      title: "Trust is built in small moments",
      insight:
        "Trust grows when you do what you said, especially in small things. A two-line message keeps a promise even when plans change.",
      source: "John Gottman, What Makes Love Last?",
      tryThis: "If plans change, send a heads-up before the time you promised. Every time.",
    },
    practice: {
      as: "Ritika",
      line: "You said 7. It's 8:30. Not even a message?",
      skill: "Own the promise",
      tip: "Don't explain work. Say you should have messaged, and what you'll do next time.",
    },
  },
  {
    id: "ex-instagram",
    track: "trust",
    title: "The ex on Instagram",
    hook: "Clear lines with old flames",
    couple: ["Tanvi", "Rohit"],
    frames: [
      {
        kicker: "A notification",
        caption: "Rohit's ex liked three of his photos. He liked one of hers.",
        prop: "phone",
      },
      {
        kicker: "Tanvi notices",
        caption: "She tries to sound casual.",
        lines: [{ who: "Tanvi", text: "Still in touch with Ayesha?", side: L }],
      },
      {
        kicker: "He laughs it off",
        caption: "To him it means nothing.",
        lines: [{ who: "Rohit", text: "It's just a like! You're being insecure.", side: R }],
      },
      { kicker: "She goes quiet", caption: "Now she feels foolish and worried.", mood: "apart" },
    ],
    lesson: {
      heard: "You're being insecure.",
      meant: "Your feelings are a problem I don't want to deal with.",
      title: "Reassure, don't label",
      insight:
        "Calling your partner insecure ends the talk but not the worry. Reassure, and agree what feels okay with exes for both of you.",
      tryThis: "Talk about what contact with exes feels fine, and what doesn't, for each of you.",
    },
    practice: {
      as: "Tanvi",
      line: "So you're still in touch with Ayesha?",
      skill: "Reassure",
      tip: "Don't label the worry. Explain plainly and offer what would help her feel secure.",
    },
  },
  {
    id: "sliding-door",
    track: "trust",
    title: "The sliding door moment",
    hook: "Trust is built when it's inconvenient",
    couple: ["Ira", "Neil"],
    frames: [
      {
        kicker: "Late at night",
        caption: "Neil wants to finish his book. Ira comes in, eyes red.",
        mood: "apart",
      },
      {
        kicker: "The choice",
        caption: "He could say “we'll talk tomorrow”. It's late. He's tired.",
      },
      {
        kicker: "He puts the book down",
        caption: "She had a terrible call with her sister.",
        mood: "close",
        lines: [
          { who: "Neil", text: "Come here. What happened?", side: R },
          { who: "Ira", text: "I didn't want to bother you.", side: L },
        ],
      },
      {
        kicker: "Years later",
        caption: "Ira still remembers that night. That's when she knew he'd be there.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "I didn't want to bother you.",
      meant: "Can I count on you when I'm hurting?",
      title: "Trust is built in sliding-door moments",
      insight:
        "Ordinary moments where you can turn toward your partner or away. Each time you turn toward, trust grows a little.",
      source: "John Gottman, What Makes Love Last?",
      tryThis: "Notice one moment this week when turning toward is inconvenient. Do it anyway.",
    },
    practice: {
      as: "Ira",
      line: "Sorry, I know it's late. I just had an awful call with Didi.",
      skill: "Turn toward",
      tip: "Stop what you're doing, invite them in, and ask what happened.",
    },
  },
  {
    id: "small-lie",
    track: "trust",
    title: "The small lie about the bill",
    hook: "Why little lies matter",
    couple: ["Kriti", "Ankit"],
    frames: [
      {
        kicker: "Monday",
        caption: "Ankit spent ₹6,000 on a gaming headset. He told Kriti it was ₹1,500.",
        prop: "money",
      },
      {
        kicker: "Thursday",
        caption: "The receipt arrives by email on the shared laptop.",
        prop: "laptop",
      },
      {
        kicker: "She's not upset about money",
        caption: "She's upset about the lie.",
        mood: "apart",
        lines: [{ who: "Kriti", text: "If you'd lie about this, what else?", side: L }],
      },
      {
        kicker: "He finally says it",
        caption: "The real reason comes out.",
        lines: [
          { who: "Ankit", text: "I thought you'd judge me. That's on me, not you.", side: R },
        ],
      },
    ],
    lesson: {
      heard: "It was only ₹1,500.",
      meant: "I was scared of your disapproval.",
      title: "Small lies cost big trust",
      insight:
        "People lie about small things to avoid judgement. Make it safe to tell the truth, and be the one who tells it.",
      tryThis: "Tell your partner one small thing you've been avoiding saying.",
    },
    practice: {
      as: "Kriti",
      line: "Why did you lie about the price?",
      skill: "Tell the whole truth",
      tip: "Say exactly what you did and why you were scared. No minimising.",
    },
  },
  {
    id: "rebuild",
    track: "trust",
    title: "Rebuilding after",
    hook: "Three steps back to trust",
    couple: ["Mehak", "Sahil"],
    frames: [
      {
        kicker: "After a betrayal",
        caption: "Sahil hid debts for a year. Mehak found out from a recovery call.",
        prop: "phone",
        mood: "apart",
      },
      {
        kicker: "First, atone",
        caption: "He doesn't defend. He answers every question.",
        lines: [
          { who: "Sahil", text: "Ask me anything. I'll answer, even the hard parts.", side: R },
        ],
      },
      {
        kicker: "Then, attune",
        caption: "He learns to listen to her fear without fixing it.",
        lines: [{ who: "Mehak", text: "Some days I'm fine, some days I'm not.", side: L }],
      },
      {
        kicker: "Then, attach",
        caption: "Months later, they make new promises, and he keeps them.",
        mood: "close",
      },
    ],
    lesson: {
      heard: "I'm sorry.",
      meant: "I want to rebuild, if you'll let me.",
      title: "Atone, attune, attach",
      insight:
        "Trust comes back in stages: full honesty and remorse, then listening without defending, then a new start with new promises.",
      source: "John Gottman's atone, attune, attach model",
      tryThis:
        "If you're rebuilding, talk to a counsellor too. Coach › Talk can help you find one.",
    },
    practice: {
      as: "Mehak",
      line: "How can I ever trust you again?",
      skill: "Atone",
      tip: "Don't ask for trust. Offer complete honesty and patience.",
    },
  },
];

export function storiesIn(track: TrackId): Story[] {
  return stories.filter((s) => s.track === track);
}

const topicTrack: Record<Topic, TrackId> = {
  self: "talk",
  apps: "talk",
  attraction: "talk",
  communication: "talk",
  conflict: "talk",
  boundaries: "trust",
  consent: "intimacy",
  safety: "trust",
  breakup: "talk",
  attachment: "talk",
  family: "family",
  inlaws: "family",
  money: "money",
  career: "money",
  friends: "talk",
  intimacy: "intimacy",
  trust: "trust",
  commitment: "talk",
  compatibility: "family",
  home: "home",
  parenting: "family",
  wellbeing: "talk",
  distance: "talk",
};

/** An engine story in the shape the story, lesson and practice screens use. */
export function fromEngine(e: EngineStory): Story {
  const cited = citeSources(e.sourceIds);
  return {
    id: e.id,
    track: topicTrack[e.topic],
    title: e.title,
    hook: e.hook,
    couple: e.cast,
    frames: e.frames.map((f) => ({
      kicker: f.kicker,
      caption: f.caption,
      ...(f.lines ? { lines: f.lines } : {}),
      ...(f.prop ? { prop: f.prop } : {}),
      ...(f.mood ? { mood: f.mood } : {}),
      ...(f.third ? { third: f.third } : {}),
    })),
    lesson: {
      heard: e.lesson.heard,
      meant: e.lesson.meant,
      title: e.lesson.title,
      insight: e.lesson.insight,
      ...(e.lesson.fact ? { fact: e.lesson.fact } : {}),
      ...(cited.length ? { source: `From ${cited.slice(0, 2).join("; ")}` } : {}),
      tryThis: e.lesson.tryThis,
    },
    practice: e.practice,
    guide: e.guide,
    forStages: e.stages,
    ages: e.ages,
  };
}

/** Stories the coach agent wrote for this member (registered at start-up). */
const written = new Map<string, EngineStory>();
export function registerStories(list: readonly EngineStory[]) {
  for (const s of list) written.set(s.id, s);
}

export function storyById(id: string): Story | undefined {
  const own = stories.find((s) => s.id === id);
  if (own) return own;
  const mine = written.get(id);
  if (mine) return fromEngine(mine);
  const e = engineStory(id);
  return e ? fromEngine(e) : undefined;
}

/** The story to offer after this one: the next in its track, or the next for the same stage. */
export function nextStory(story: Story): Story | undefined {
  if (!story.forStages) {
    const inTrack = storiesIn(story.track);
    return inTrack[inTrack.findIndex((s) => s.id === story.id) + 1];
  }
  const stage = story.forStages[0];
  const [lo, hi] = story.ages ?? [18, 40];
  const list = engine.stories.filter(
    (s) => stage && s.stages.includes(stage) && s.ages[0] <= hi && s.ages[1] >= lo,
  );
  const next = list[list.findIndex((s) => s.id === story.id) + 1];
  return next ? fromEngine(next) : undefined;
}

export function trackOf(id: TrackId): Track {
  return tracks.find((t) => t.id === id) ?? at(tracks, 0);
}

/** Story of the day: changes daily, same for everyone. */
export function storyOfTheDay(day: string): Story {
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return at(stories, ((n % stories.length) + stories.length) % stories.length);
}

/** A rough reading time: 20 seconds a frame plus the lesson. */
export function storyMinutes(s: Story): number {
  return Math.max(2, Math.round((s.frames.length * 20 + 60) / 60));
}

export interface PracticeFeedback {
  good: string[];
  watch: string[];
  note: string;
}

/**
 * The preview's stand-in for the AI's practice feedback: simple word patterns that spot
 * turning toward, owning it and asking, and flag defending and blaming.
 */
export function practiceFeedback(text: string): PracticeFeedback {
  const t = text.toLowerCase();
  const good: string[] = [];
  const watch: string[] = [];
  if (/\?|tell me|what happened|how (are|was|did)|kya hua|batao/.test(t))
    good.push("Asked a question");
  if (/sorry|my fault|i should have|i shouldn't|maaf|galti/.test(t)) good.push("Owned it");
  if (/(sounds|must be|must have been|you feel|you felt|i can see|i understand|i hear)/.test(t))
    good.push("Named their feeling");
  if (/thank|shukriya|dhanyavaad/.test(t)) good.push("Said thanks");
  if (/(together|both of us|we can|let's|let us|hum dono)/.test(t)) good.push("Made it ours");
  if (/\b(but|lekin|par)\b/.test(t)) watch.push("“But” cancels what came before");
  if (/\b(always|never|hamesha|kabhi nahi)\b/.test(t)) watch.push("Always or never");
  if (/(you're being|you are being|overreact|calm down|big deal|insecure|drama)/.test(t))
    watch.push("Dismissing");
  if (/sorry.*sorry/.test(t)) watch.push("Rushed apology");
  const note =
    good.length === 0
      ? "Try starting with what they might be feeling, then ask one question."
      : watch.length
        ? "Good start. Try it once more without the parts flagged above."
        : "That would land well. Try saying it to them for real this week.";
  return { good, watch, note };
}
