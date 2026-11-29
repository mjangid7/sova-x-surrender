import { useEffect, useState } from "react";
import { storage } from "@/lib/storage";
import { answerCache, fingerprint, type AiAnswer, type Ask } from "./ai-cache";

/** The AI's answer to structured answers, from the cache when someone answered the same. */
export function useAiAnswer(ask: Ask | null): AiAnswer | null {
  const [answer, setAnswer] = useState<AiAnswer | null>(null);
  const key = ask ? fingerprint(ask) : null;
  useEffect(() => {
    if (!ask) return setAnswer(null);
    let live = true;
    void answerCache(storage)
      .respond(ask)
      .then((a) => live && setAnswer(a));
    return () => {
      live = false;
    };
    // The fingerprint is the identity of the ask.
  }, [key]);
  return answer;
}
