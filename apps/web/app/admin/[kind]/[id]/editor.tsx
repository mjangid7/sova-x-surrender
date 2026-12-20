"use client";

import { useActionState } from "react";
import { saveItem, type SaveState } from "../../actions";

/** The item editor: its JSON, whether it's published, and what's wrong if it won't save. */
export function Editor(props: {
  kind: string;
  id: string | null;
  data: string;
  published: boolean;
  version: number | null;
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveItem, { errors: [] });
  const version = state.saved ?? props.version;
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={props.kind} />
      <input type="hidden" name="version" value={version ?? ""} />
      {props.id ? (
        <input type="hidden" name="id" value={props.id} />
      ) : (
        <label className="field">
          <span>Id (lower-case words joined by dashes; a year profile is age-NN)</span>
          <input name="id" required pattern="[a-z0-9][a-z0-9-]{1,79}" />
        </label>
      )}
      <label className="field">
        <span>Content (JSON)</span>
        <textarea
          name="data"
          defaultValue={props.data}
          rows={30}
          spellCheck={false}
          style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, width: "100%" }}
        />
      </label>
      <label style={{ display: "block", margin: "12px 0" }}>
        <input type="checkbox" name="published" defaultChecked={props.published} /> Published (shown
        in the app)
      </label>
      {state.errors.length > 0 && (
        <div role="alert" className="error">
          <p>Not saved:</p>
          <ul>
            {state.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {state.saved !== undefined && state.errors.length === 0 && (
        <p role="status">Saved as version {state.saved}.</p>
      )}
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
