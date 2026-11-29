/** The founder password form, returning to the admin page. */
export function AdminSignIn({ error }: { error: boolean }) {
  return (
    <main>
      <h1>Content</h1>
      <form action="/api/dashboard" method="post">
        <input type="hidden" name="next" value="/admin" />
        <label className="field">
          <span>Founder password</span>
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        {error && (
          <p role="alert" className="error">
            That password didn&apos;t work.
          </p>
        )}
        <button className="button" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
