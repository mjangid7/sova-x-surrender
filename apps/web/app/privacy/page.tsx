import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { legalDetails } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy policy · Surrender" };

/**
 * The privacy policy, written for the Digital Personal Data Protection Act, 2023 and the
 * DPDP Rules, 2025: what is collected, for which purpose, who processes it, how long it is
 * kept, and the member's rights. DRAFT for legal review. Square brackets mark facts to
 * confirm before publishing.
 */
export default function Privacy() {
  const d = legalDetails();
  return (
    <LegalPage title="Privacy policy" details={d}>
      <p>
        Surrender is run by {d.entity} ({d.address}), &ldquo;we&rdquo; below. This policy explains
        what personal data we collect, why, who helps us process it, how long we keep it and the
        rights you have. Surrender is for adults aged 18 and over.
      </p>

      <h2>Our promises</h2>
      <ul>
        <li>We never sell your data and never show ads.</li>
        <li>
          What you write privately to the coach is never shown to your partner, a match, your family
          or our staff, and is never used for matching or advertising.
        </li>
        <li>Coach and shared messages are encrypted before they are stored.</li>
        <li>You can delete your account and data yourself at any time.</li>
      </ul>

      <h2>What we collect, and why</h2>
      <p>We ask for your consent to each purpose below, separately, when it first applies.</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Purpose</th>
            <th scope="col">Data</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Joining the waitlist</td>
            <td>
              Email or mobile number, age, city, gender, whether you are single or partnered, and
              who invited you
            </td>
          </tr>
          <tr>
            <td>Your account and sign-in</td>
            <td>Mobile number (for a one-time code), name, date of birth, language, time zone</td>
          </tr>
          <tr>
            <td>Personal coaching (Me)</td>
            <td>
              Your messages to the coach, daily check-ins and moods, reflections, your expectations
              answers, relationship stage, and, if you choose to give them, gender, situation and
              whether you have children. The coach keeps short notes of goals and commitments you
              make, which you can see and delete
            </td>
          </tr>
          <tr>
            <td>Your shared space with a partner (Us)</td>
            <td>
              Invitations, messages in shared conversations, agreements, weekly check-ins and
              appreciation notes. Your partner sees these; nothing from Me is shared
            </td>
          </tr>
          <tr>
            <td>Keeping people safe</td>
            <td>
              An automatic check reads each message before the coach or mediator answers, to spot
              danger, self-harm or signs that someone is under 18. We record the category and action
              taken, never the message text
            </td>
          </tr>
          <tr>
            <td>Payments</td>
            <td>
              Which plan you have and when it renews. Card and UPI details go to Google Play or the
              App Store, never to us
            </td>
          </tr>
          <tr>
            <td>Reminders</td>
            <td>A device token so we can send the notifications you switch on</td>
          </tr>
          <tr>
            <td>Fixing problems and improving the app</td>
            <td>
              Crash reports and usage events (such as &ldquo;finished a check-in&rdquo;), tied to a
              random id, never your phone number or message content
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Match, for meeting new people, is not open yet. Before it opens, this policy will add the
        identity check and profile data it needs, and we will ask for your consent separately.
      </p>

      <h2>Who processes your data for us</h2>
      <ul>
        <li>
          <strong>Supabase:</strong> our database and sign-in, hosted in Mumbai, India.
        </li>
        <li>
          <strong>Anthropic and Google:</strong> the AI models that write the coach&apos;s and
          mediator&apos;s replies and run the safety check. Your message, with the context the coach
          needs (your first name and notes, never your phone number), is sent to them in the United
          States to produce a reply. [Confirm before publishing: both contracts forbid training
          their models on our members&apos; data.]
        </li>
        <li>
          <strong>Google Play, the App Store and RevenueCat:</strong> payments and subscriptions.
        </li>
        <li>
          <strong>[SMS provider]:</strong> sending your sign-in code.
        </li>
        <li>
          <strong>Expo:</strong> delivering notifications.
        </li>
        <li>
          <strong>Sentry and PostHog:</strong> crash reports and usage events, stored in the
          European Union.
        </li>
        <li>
          <strong>Vercel:</strong> hosting this website.
        </li>
      </ul>
      <p>
        Indian law allows personal data to be processed outside India, except in countries the
        Government restricts. Each provider processes data only on our instructions.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Coach messages, check-ins and notes: until you delete them or your account.</li>
        <li>Shared conversations and agreements: until the shared space closes.</li>
        <li>Safety records: 12 months. Usage counts: 13 months.</li>
        <li>
          Waitlist entries: until six months after Surrender opens to everyone, or sooner if you
          ask.
        </li>
        <li>
          Deleted data can remain in encrypted backups for up to 30 days before it is gone for good.
        </li>
      </ul>

      <h2>Your rights</h2>
      <ul>
        <li>
          See a summary of your data and how we use it, and download a copy (Settings, Export).
        </li>
        <li>Correct or update it.</li>
        <li>
          Erase it, by deleting a conversation or your whole account (Settings, Delete account).
        </li>
        <li>
          Withdraw consent for any purpose. Withdrawing doesn&apos;t affect what was done before.
        </li>
        <li>Name someone to use these rights for you if you die or cannot act yourself.</li>
        <li>Complain to our grievance officer, and then to the Data Protection Board of India.</li>
      </ul>
      <p>
        We answer requests within 90 days at the latest. See <a href="/grievance">Grievances</a> for
        how to reach us.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        If your personal data is ever exposed in a breach, we will tell you promptly and plainly:
        what happened, what it may mean for you, what we have done, and who to contact.
      </p>

      <h2>Children</h2>
      <p>
        Surrender is only for adults. If we learn that someone is under 18, we restrict the account
        and delete its data. If you think a child is using Surrender, tell the grievance officer.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a way that affects you, we will tell you in the app before the
        change applies.
      </p>
    </LegalPage>
  );
}
