/**
 * The ten principles (docs/prd-and-roadmap.md) and the coach's map from
 * what a member says to the one principle that fits (docs/prd-and-roadmap.md).
 */
export interface Principle {
  number: number;
  title: string;
  meaning: string;
  exercise: string;
  /** A typical thing a member says when this principle applies. */
  userSays: string;
  /** The question the coach asks to open it up. */
  coachAsks: string;
}

export const principles: readonly Principle[] = [
  {
    number: 1,
    title: "Commitment is a decision",
    meaning: "You stay and work through bad phases instead of leaving when feelings dip",
    exercise: "Write what would make you stay through a hard year",
    userSays: "I am not sure they are the one",
    coachAsks: "What would you need to see to decide, either way?",
  },
  {
    number: 2,
    title: "Respect, never contempt",
    meaning: "Disagreement is normal. Mockery, insults and eye-rolling destroy a relationship",
    exercise: "Rewrite three contemptuous lines as respectful ones",
    userSays: "We keep insulting each other when we fight",
    coachAsks: "What did you want them to understand in that moment?",
  },
  {
    number: 3,
    title: "Trust and acceptance",
    meaning:
      "Each lets the other lead where they are stronger and accepts them as they are: not giving up yourself, but giving up the need to control everything",
    exercise: "Name two areas where you would trust a partner's lead",
    userSays: "I cannot let them handle this, I have to control it",
    coachAsks: "What would it cost you to trust them with this once?",
  },
  {
    number: 4,
    title: "Clear, agreed roles",
    meaning: "Both know who carries what, so nothing is fought over daily",
    exercise: "Complete the expectations profile honestly",
    userSays: "We never agreed who does what",
    coachAsks: "Which areas have you actually discussed?",
  },
  {
    number: 5,
    title: "Shared purpose",
    meaning: "The couple is building something together: home, family, wealth",
    exercise: "Describe the life you want to have built in ten years",
    userSays: "We want different lives",
    coachAsks: "What does each of you picture in ten years?",
  },
  {
    number: 6,
    title: "Realistic expectations",
    meaning: "One person cannot be your everything. Good and reliable beats perfect",
    exercise: "Sort a list of expectations into fair and unfair",
    userSays: "Nobody I meet is good enough",
    coachAsks: "Which of these would still matter after five years together?",
  },
  {
    number: 7,
    title: "Repair after conflict",
    meaning: "Fights happen. What matters is how fast and how well you make up",
    exercise: "Practise an apology and a repair line on a scenario",
    userSays: "We have not spoken since the argument",
    coachAsks: "What is the smallest first move you could make?",
  },
  {
    number: 8,
    title: "Appreciation and duty",
    meaning: "Each gives more than they keep score of, and says thank you often",
    exercise: "List what you will give, before what you want",
    userSays: "I do everything and get nothing back",
    coachAsks: "What do they do that you have stopped noticing?",
  },
  {
    number: 9,
    title: "Loyalty and honesty about money",
    meaning: "No secrets about people or finances",
    exercise: "Answer the money questions: income, debt, family support",
    userSays: "I have not told them about my loan",
    coachAsks: "What are you afraid will happen when you tell them?",
  },
  {
    number: 10,
    title: "Family and community",
    meaning:
      "A serious relationship in India involves two families. Boundaries and belonging both matter",
    exercise: "Describe the role you expect each family to play",
    userSays: "My parents do not approve",
    coachAsks: "What exactly is their worry, in their words?",
  },
] as const;
