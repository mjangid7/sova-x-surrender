import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { legalDetails } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of use · Surrender" };

/**
 * Terms of use, including the rules of conduct the IT Rules, 2021 ask a platform to
 * publish. DRAFT for legal review. Square brackets mark facts to confirm before publishing.
 */
export default function Terms() {
  const d = legalDetails();
  return (
    <LegalPage title="Terms of use" details={d}>
      <p>
        These terms are an agreement between you and {d.entity} ({d.address}) for using the
        Surrender app and website. By creating an account you accept them. Please also read our{" "}
        <a href="/privacy">privacy policy</a>.
      </p>

      <h2>Who can use Surrender</h2>
      <ul>
        <li>You must be 18 or older and able to agree to these terms.</li>
        <li>You must give true information about your age and relationship status.</li>
        <li>One account per person. Keep your phone and sign-in codes to yourself.</li>
      </ul>

      <h2>What the coach is, and isn&apos;t</h2>
      <ul>
        <li>
          The coach and mediator are AI. They help you think about your relationships. They are not
          therapists, counsellors, doctors or lawyers, and they can be wrong.
        </li>
        <li>
          Don&apos;t rely on them for medical, legal, financial or safety decisions. For those, see
          a professional.
        </li>
        <li>
          Surrender is not an emergency service. If you or someone else is in danger, call 112. For
          mental health support at any time, call Tele-MANAS on 14416.
        </li>
        <li>
          If a message suggests danger or self-harm, the coach stops and shares helplines instead of
          coaching.
        </li>
      </ul>

      <h2>Rules of conduct</h2>
      <p>You must not use Surrender to post, share or send anything that:</p>
      <ul>
        <li>threatens, harasses, abuses, stalks or controls another person;</li>
        <li>is sexual, obscene, or involves anyone under 18 in any way;</li>
        <li>
          is hateful, or demeans anyone for their religion, caste, gender or any other part of who
          they are;
        </li>
        <li>impersonates someone, or is false or misleading on purpose;</li>
        <li>
          invades someone&apos;s privacy, including sharing a partner&apos;s messages without their
          consent;
        </li>
        <li>infringes anyone&apos;s rights, or breaks any law in force in India;</li>
        <li>contains viruses or tries to break, overload or get around the app&apos;s security.</li>
      </ul>
      <p>
        If you break these rules we may remove content, pause or close your account, and where the
        law requires it, report to the authorities. You can report anything that breaks them to the
        grievance officer.
      </p>

      <h2>Your shared space</h2>
      <ul>
        <li>What you write in a shared conversation is seen by your partner.</li>
        <li>Either partner can leave at any time, which closes the space for both.</li>
        <li>
          An agreement you make in the app is a record for the two of you, not a legal contract.
        </li>
      </ul>

      <h2>Paid plans</h2>
      <ul>
        <li>
          The couple plan is sold through Google Play or the App Store, at the price shown there,
          for the period you choose. One purchase covers both partners.
        </li>
        <li>
          Plans renew automatically until you cancel in your Google Play or App Store subscriptions.
          Cancelling stops the next renewal; the plan stays on until the period you paid for ends.
        </li>
        <li>
          Refunds follow Google Play&apos;s or the App Store&apos;s refund rules. [Confirm any
          refund promise of our own before publishing.]
        </li>
      </ul>

      <h2>Your content</h2>
      <p>
        What you write stays yours. You let us store and process it only to run Surrender for you,
        as the privacy policy describes.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can delete your account at any time in Settings. We may close an account that breaks
        these terms, and will tell you why unless the law or someone&apos;s safety stops us.
      </p>

      <h2>Liability</h2>
      <p>
        We work hard to keep Surrender available and safe, but we provide it as it is. To the extent
        the law allows, we are not liable for decisions you make based on the coach&apos;s
        suggestions, or for losses that we could not reasonably foresee. Nothing here limits rights
        you have under the Consumer Protection Act, 2019 or any other law that cannot be excluded.
        [Liability cap to be set with the lawyer.]
      </p>

      <h2>Law and disputes</h2>
      <p>
        These terms are governed by the laws of India. Please raise any problem with the{" "}
        <a href="/grievance">grievance officer</a> first. Courts in [city] have jurisdiction.
      </p>

      <h2>Changes</h2>
      <p>
        We will tell you in the app before a change to these terms applies to you. If you don&apos;t
        agree, you can delete your account.
      </p>
    </LegalPage>
  );
}
