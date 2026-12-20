import { locales, messages, type Locale } from "@surrender/shared";

export function LanguageSwitch({
  current,
  back,
  label,
}: {
  current: Locale;
  back: string;
  label: string;
}) {
  return (
    <form action="/api/lang" method="post" className="lang">
      <input type="hidden" name="back" value={back} />
      <span className="sr-only">{label}</span>
      {locales.map((l) => (
        <button
          key={l}
          type="submit"
          name="lang"
          value={l}
          aria-pressed={l === current}
          className={l === current ? "chip chip-on" : "chip"}
        >
          {messages[l].languageName}
        </button>
      ))}
    </form>
  );
}
