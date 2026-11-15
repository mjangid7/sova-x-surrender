import { Track } from "@/components/Track";
import { t } from "@/lib/i18n";
import { Quiz } from "./Quiz";

export const dynamic = "force-dynamic";

export default async function QuizPage() {
  const m = await t();
  return (
    <main>
      <Track kind="quiz_start" />
      <Quiz m={m} />
    </main>
  );
}
