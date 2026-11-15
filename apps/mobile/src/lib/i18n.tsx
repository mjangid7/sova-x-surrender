import { getLocales } from "expo-localization";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { isLocale, messages, type Locale, type Messages } from "@surrender/shared";
import { storage } from "./storage";

const KEY = "surrender.locale";

/** Hindi phone settings get Hinglish; everyone else starts in English. */
export function deviceLocale(languageCodes: (string | null)[]): Locale {
  return languageCodes.some((c) => c === "hi") ? "hi" : "en";
}

interface I18n {
  locale: Locale;
  m: Messages;
  setLocale(locale: Locale): void;
}

const I18nContext = createContext<I18n>({
  locale: "en",
  m: messages.en,
  setLocale: () => undefined,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    deviceLocale(getLocales().map((l) => l.languageCode)),
  );
  useEffect(() => {
    void storage.getItem(KEY).then((saved) => {
      if (isLocale(saved)) setLocaleState(saved);
    });
  }, []);
  const value = useMemo<I18n>(
    () => ({
      locale,
      m: messages[locale],
      setLocale: (next) => {
        setLocaleState(next);
        void storage.setItem(KEY, next);
      },
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}
