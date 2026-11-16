"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { format, quizQuestions, type Messages, type QuizAnswers } from "@surrender/shared";

type Draft = Partial<Record<keyof QuizAnswers, { choice: string; non_negotiable: boolean }>>;

export function Quiz({ m }: { m: Messages }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Draft>({});
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const total = quizQuestions.length;
  const finishing = step === total;
  const question = quizQuestions[step];

  async function submit() {
    setBusy(true);
    setFailed(false);
    const response = await fetch("/api/quiz", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers, display_name: name.trim() || null }),
    }).catch(() => null);
    if (!response?.ok) {
      setBusy(false);
      setFailed(true);
      return;
    }
    const { share_code } = (await response.json()) as { share_code: string };
    router.push(`/r/${share_code}`);
  }

  if (finishing || !question) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h1>{m.result.title}</h1>
        <label className="field">
          <span>{m.quiz.nameLabel}</span>
          <input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            aria-describedby="name-hint"
          />
          <small id="name-hint">{m.quiz.nameHint}</small>
        </label>
        {failed && (
          <p role="alert" className="error">
            {m.waitlist.error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="button button-quiet" onClick={() => setStep(total - 1)}>
            {m.quiz.back}
          </button>
          <button type="submit" className="button" disabled={busy}>
            {m.quiz.finish}
          </button>
        </div>
      </form>
    );
  }

  const area = question.area;
  const current = answers[area];
  const nextArea = quizQuestions[step + 1]?.area;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (current) setStep(step + 1);
      }}
    >
      <p className="eyebrow">
        {m.quiz.title} · {format(m.quiz.progress, { current: step + 1, total })}
      </p>
      <progress max={total} value={step + 1} aria-hidden="true" />
      <fieldset>
        <legend>
          <span className="area">{m.quiz.areas[area]}</span>
          <span className="question">{m.quiz.scenarios[area]}</span>
        </legend>
        <p className="hint">{m.quiz.hint}</p>
        {question.choices.map((choice) => {
          const text = m.quiz.choices[choice as keyof Messages["quiz"]["choices"]];
          const scenario =
            area === "emotional_needs"
              ? null
              : m.quiz.scenarioChoices[area][
                  choice as keyof Messages["quiz"]["scenarioChoices"]["money"]
                ];
          return (
            <label
              key={choice}
              className={current?.choice === choice ? "option option-on" : "option"}
            >
              <input
                type="radio"
                name={area}
                value={choice}
                checked={current?.choice === choice}
                onChange={() =>
                  setAnswers({
                    ...answers,
                    [area]: { choice, non_negotiable: current?.non_negotiable ?? false },
                  })
                }
              />
              <span className="option-label">{scenario ?? text.label}</span>
              <span className="option-detail">{scenario ? text.label : text.detail}</span>
            </label>
          );
        })}
        <label className="check">
          <input
            type="checkbox"
            checked={current?.non_negotiable ?? false}
            disabled={!current}
            onChange={(e) =>
              current &&
              setAnswers({ ...answers, [area]: { ...current, non_negotiable: e.target.checked } })
            }
          />
          <span>
            {m.quiz.nonNegotiable}
            <small>{m.quiz.nonNegotiableHint}</small>
          </span>
        </label>
      </fieldset>
      <div className="actions">
        {step > 0 && (
          <button type="button" className="button button-quiet" onClick={() => setStep(step - 1)}>
            {m.quiz.back}
          </button>
        )}
        <button type="submit" className="button" disabled={!current}>
          {m.quiz.continue}
        </button>
      </div>
      {nextArea && (
        <p className="footnote">{format(m.quiz.next, { area: m.quiz.areas[nextArea] })}</p>
      )}
    </form>
  );
}
