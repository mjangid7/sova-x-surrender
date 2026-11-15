import { expectationAreas } from "@surrender/shared";

export default function Home() {
  return (
    <main>
      <span className="badge">Coming soon</span>
      <h1>Become the partner you want to be.</h1>
      <p className="lede">
        Surrender is a daily relationship app built on understanding, compatibility, accountability,
        respect and responsibility.
      </p>
      <p>
        The expectations quiz covers {expectationAreas.length} areas of a life together. The
        waitlist opens soon.
      </p>
    </main>
  );
}
