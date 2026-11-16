import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

/**
 * Speaking instead of typing. In the browser this uses the built-in speech recogniser
 * (Chrome, Edge and Safari), which understands Indian English and Hindi. On a phone the
 * keyboard's own microphone does the same job, so the app points people to it.
 */
export type VoiceLanguage = "en-IN" | "hi-IN";

/** Hinglish is heard best by the Indian English recogniser. */
export const voiceLanguages: { key: string; label: string; lang: VoiceLanguage }[] = [
  { key: "en", label: "English", lang: "en-IN" },
  { key: "hi", label: "हिन्दी", lang: "hi-IN" },
  { key: "hinglish", label: "Hinglish", lang: "en-IN" },
];

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionClass = new () => Recognition;

function recogniser(): RecognitionClass | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function voiceSupported(): boolean {
  return recogniser() !== null;
}

/** Joins spoken text onto what is already written, with one space between. */
export function appendSpoken(current: string, spoken: string): string {
  const said = spoken.trim();
  if (!said) return current;
  const before = current.trimEnd();
  return before ? `${before} ${said}` : said;
}

export interface Voice {
  supported: boolean;
  listening: boolean;
  /** Words heard so far that are not final yet. */
  interim: string;
  error: string | null;
  start(language?: VoiceLanguage): void;
  stop(): void;
}

/** Listens until stopped; each finished phrase goes to onText. */
export function useVoice(onText: (text: string) => void): Voice {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const handler = useRef(onText);
  handler.current = onText;

  useEffect(() => () => active.current?.stop(), []);

  const start = useCallback((language: VoiceLanguage = "en-IN") => {
    const Rec = recogniser();
    if (!Rec) {
      setError("keyboard");
      return;
    }
    active.current?.stop();
    const rec = new Rec();
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (!result) continue;
        if (result.isFinal) handler.current(result[0].transcript);
        else pending += result[0].transcript;
      }
      setInterim(pending);
    };
    rec.onerror = (e) => setError(e.error === "not-allowed" ? "blocked" : "failed");
    rec.onend = () => {
      setListening(false);
      setInterim("");
      if (active.current === rec) active.current = null;
    };
    setError(null);
    active.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError("failed");
    }
  }, []);

  const stop = useCallback(() => {
    active.current?.stop();
  }, []);

  return { supported: recogniser() !== null, listening, interim, error, start, stop };
}
