import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { legalDetails } from "@/lib/legal";

export const metadata: Metadata = { title: "Grievances · Surrender" };

/**
 * The grievance officer and how complaints are handled: rule 3(2) of the IT
 * (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, and the DPDP Act's
 * duty to publish a contact for questions about personal data. DRAFT for legal review.
 */
export default function Grievance() {
  const d = legalDetails();
  return (
    <LegalPage title="Grievances and data requests" details={d}>
      <h2>Grievance officer</h2>
      <p>
        {d.officerName}
        <br />
        {d.entity}, {d.address}
        <br />
        Email: {d.officerEmail}
      </p>
      <p>
        The grievance officer also answers questions about how we use your personal data, and
        handles requests to see, correct or erase it.
      </p>

      <h2>How to raise a complaint</h2>
      <ul>
        <li>
          Email the grievance officer from the email address or phone number on your account, or use
          Settings, then Help, in the app.
        </li>
        <li>Say what happened, when, and what you would like us to do.</li>
        <li>
          Please don&apos;t send passwords, one-time codes, ID documents or bank details. We will
          never ask for them by email.
        </li>
      </ul>

      <h2>What happens next</h2>
      <ul>
        <li>We acknowledge your complaint within 24 hours.</li>
        <li>We resolve it within 15 days of receiving it.</li>
        <li>
          We answer a request to see, correct or erase your personal data within 90 days at the
          latest, and usually much sooner. You can delete your account and data yourself at any time
          in Settings.
        </li>
      </ul>

      <h2>If you are not satisfied</h2>
      <p>
        You can complain about how we handle your personal data to the Data Protection Board of
        India, which takes complaints online.
      </p>

      <h2>If you are in danger</h2>
      <p>
        Surrender is not an emergency service. In an emergency, call 112. For free mental health
        support at any time, call Tele-MANAS on 14416. Women can also call the Women Helpline on
        181.
      </p>
    </LegalPage>
  );
}
