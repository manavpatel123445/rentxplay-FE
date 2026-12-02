import type { Metadata } from "next";
import { PolicyPage } from "@/components/layout/policy-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What GearLoop collects about you, why, and what you can do about it.",
};

/** Public privacy policy (also the one Google's OAuth consent screen links to). Draft until legal review. */
export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy Policy" updated="1 December 2026">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Your email address and, if you sign up with a password, a secure hash of it (never the password itself).</li>
          <li>
            If you use Continue with Google: your Google account&apos;s email address, name and a Google account
            identifier. We don&apos;t get your Google password or access to anything else in your Google account.
          </li>
          <li>Your mobile number, once you add it before a first booking.</li>
          <li>Your bookings, listings and messages with owners or renters.</li>
          <li>The area you choose for nearby search, kept on your device.</li>
        </ul>
      </section>
      <section>
        <h2>Why we use it</h2>
        <p>
          To run your account and sign you in, to arrange rentals between owners and renters, to keep the service
          safe (for example, limiting repeated failed logins), and to contact you about your bookings.
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          We use cookies only to keep you signed in and secure. They can&apos;t be read by scripts on the page, and we
          don&apos;t use advertising or tracking cookies.
        </p>
      </section>
      <section>
        <h2>Who we share it with</h2>
        <p>
          The owner or renter of a booking sees what they need to complete it. Payments are handled by Razorpay. We
          don&apos;t sell your data.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can update your details from your account page, and ask us to delete your account and its data at any
          time.
        </p>
      </section>
    </PolicyPage>
  );
}
