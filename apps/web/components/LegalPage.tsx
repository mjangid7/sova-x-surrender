import Link from "next/link";
import type { ReactNode } from "react";
import type { LegalDetails } from "@/lib/legal";

/** The frame for the privacy policy, terms and grievance page. */
export function LegalPage({
  title,
  details,
  children,
}: {
  title: string;
  details: LegalDetails;
  children: ReactNode;
}) {
  return (
    <main className="legal">
      <p className="wordmark">
        <Link href="/">Surrender</Link>
      </p>
      <h1>{title}</h1>
      {details.draft && (
        <p role="note" className="error">
          Draft for legal review. This text has not yet been approved by a lawyer and may change
          before Surrender opens.
        </p>
      )}
      <p>Last updated {details.updated}.</p>
      {children}
      <nav aria-label="Legal">
        <Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of use</Link> ·{" "}
        <Link href="/grievance">Grievances</Link>
      </nav>
    </main>
  );
}
