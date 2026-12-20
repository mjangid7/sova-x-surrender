import type { Lesson, Locale } from "@surrender/shared";

/** One lesson per position, in the member's language, falling back to English. */
export function pickLanguage(lessons: Lesson[], locale: Locale): Lesson[] {
  const byPosition = new Map<number, Lesson>();
  for (const lesson of lessons) {
    const current = byPosition.get(lesson.position);
    const better =
      !current ||
      (lesson.language === locale && current.language !== locale) ||
      (lesson.language === current.language && lesson.version > current.version);
    if (better) byPosition.set(lesson.position, lesson);
  }
  return [...byPosition.values()].sort((a, b) => a.position - b.position);
}
