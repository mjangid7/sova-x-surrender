"use client";

import { useState } from "react";

export function ShareBox(props: {
  url: string;
  heading: string;
  detail: string;
  copy: string;
  copied: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <section className="card card-accent" aria-labelledby="share-heading">
      <h2 id="share-heading">{props.heading}</h2>
      <p>{props.detail}</p>
      <div className="share">
        <input
          readOnly
          value={props.url}
          aria-label={props.heading}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className="button"
          onClick={() => {
            void navigator.clipboard?.writeText(props.url).then(() => setDone(true));
          }}
        >
          {done ? props.copied : props.copy}
        </button>
      </div>
      <p role="status" className="sr-only">
        {done ? props.copied : ""}
      </p>
    </section>
  );
}
