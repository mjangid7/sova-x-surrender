import { needsCode } from "@/lib/dashboard";

/** The founder sign-in form, returning to the admin page. */
export function AdminSignIn({ error }: { error: string | false }) {
  return (
    <main>
      <h1>Content</h1>
      <form action="/api/dashboard" method="post">
        <input type="hidden" name="next" value="/admin" />
        <label className="field">
          <span>Founder password</span>
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        {needsCode() && (
          <label className="field">
            <span>Code from your authenticator app</span>
            <input
              type="text"
              name="code"
              required
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
            />
          </label>
        )}
        {error && (
          <p role="alert" className="error">
            {error === "wait"
              ? "Too many attempts. Wait 15 minutes, then try again."
              : "That password or code didn't work."}
          </p>
        )}
        <button className="button" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
