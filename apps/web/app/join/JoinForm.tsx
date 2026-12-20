"use client";

import { useState } from "react";
import { format, genders, type Messages } from "@surrender/shared";

type State = "form" | "busy" | "joined" | "already";

export function JoinForm({ m }: { m: Messages }) {
  const [state, setState] = useState<State>("form");
  const [error, setError] = useState<string | null>(null);
  const [partnered, setPartnered] = useState(false);

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const age = Number(data.get("age"));
    if (age < 18) {
      setError(m.waitlist.minAge);
      return;
    }
    setState("busy");
    setError(null);
    const relationship = String(data.get("relationship"));
    const response = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contact: String(data.get("contact")).trim().replace(/\s+/g, ""),
        age,
        city: String(data.get("city")),
        gender: String(data.get("gender")),
        relationship,
        consent: data.get("consent") === "on",
      }),
    }).catch(() => null);
    if (response?.status === 409) return setState("already");
    if (!response?.ok) {
      setState("form");
      setError(m.waitlist.error);
      return;
    }
    setPartnered(relationship === "partnered");
    setState("joined");
  }

  if (state === "already")
    return (
      <p role="status" className="lede">
        {m.waitlist.alreadyJoined}
      </p>
    );
  if (state === "joined") {
    return (
      <>
        <h1>{m.waitlist.done}</h1>
        {partnered && <InviteBox m={m} />}
      </>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      <h1>{m.waitlist.title}</h1>
      <label className="field">
        <span>{m.waitlist.contact}</span>
        <input name="contact" required autoComplete="email" inputMode="email" />
      </label>
      <label className="field">
        <span>{m.waitlist.age}</span>
        <input name="age" type="number" min={18} max={100} required inputMode="numeric" />
      </label>
      <label className="field">
        <span>{m.waitlist.city}</span>
        <input name="city" required maxLength={80} autoComplete="address-level2" />
      </label>
      <fieldset>
        <legend>{m.waitlist.gender}</legend>
        {genders.map((g) => (
          <label key={g} className="inline">
            <input type="radio" name="gender" value={g} required /> {m.waitlist.genders[g]}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{m.waitlist.relationship}</legend>
        {(["single", "partnered"] as const).map((r) => (
          <label key={r} className="inline">
            <input type="radio" name="relationship" value={r} required />{" "}
            {m.waitlist.relationships[r]}
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input type="checkbox" name="consent" required />
        <span>
          {m.waitlist.consent} (<a href="/privacy">privacy policy</a>, <a href="/terms">terms</a>)
        </span>
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="button" disabled={state === "busy"}>
        {m.waitlist.submit}
      </button>
    </form>
  );
}

function InviteBox({ m }: { m: Messages }) {
  const [link, setLink] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function create() {
    const response = await fetch("/api/invites", { method: "POST" }).catch(() => null);
    if (!response?.ok) return setFailed(true);
    const { url } = (await response.json()) as { url: string };
    setLink(url);
    setMessage(format(m.invite.defaultMessage, { link: url }));
  }

  return (
    <section className="card card-accent" aria-labelledby="invite-heading">
      <h2 id="invite-heading">{m.invite.title}</h2>
      <p>{m.invite.detail}</p>
      {!link ? (
        <button type="button" className="button" onClick={() => void create()}>
          {m.invite.title}
        </button>
      ) : (
        <>
          <label className="field">
            <span>{m.invite.edit}</span>
            <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <div className="actions">
            <a
              className="button"
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
            >
              {m.invite.whatsapp}
            </a>
            <a className="button button-quiet" href={`sms:?&body=${encodeURIComponent(message)}`}>
              {m.invite.sms}
            </a>
          </div>
        </>
      )}
      {failed && (
        <p role="alert" className="error">
          {m.waitlist.error}
        </p>
      )}
    </section>
  );
}
