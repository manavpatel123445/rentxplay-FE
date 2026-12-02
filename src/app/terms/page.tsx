import type { Metadata } from "next";
import { PolicyPage } from "@/components/layout/policy-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "The rules for renting and lending gear on GearLoop.",
};

/** Public terms of service. Draft until legal review. */
export default function TermsPage() {
  return (
    <PolicyPage title="Terms" updated="1 December 2026">
      <section>
        <h2>Using GearLoop</h2>
        <p>
          GearLoop connects people in Ahmedabad who want to rent gadgets with people who own them. You need an account to
          request a booking or list an item, and the details you give must be your own and accurate.
        </p>
      </section>
      <section>
        <h2>Bookings and payment</h2>
        <ul>
          <li>A booking is confirmed only after the owner accepts it and you pay.</li>
          <li>You pay the rent, a service fee and, if you choose it, a delivery fee. The deposit is held separately.</li>
          <li>The deposit is returned after the owner checks the item back in, less any agreed damage costs.</li>
        </ul>
      </section>
      <section>
        <h2>Looking after the gear</h2>
        <p>
          Renters return items on time and in the condition they received them. Owners list only items they own,
          describe them honestly and hand them over as described.
        </p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>
          Keep your sign-in details to yourself. We may block an account that breaks these terms or puts other people at
          risk.
        </p>
      </section>
    </PolicyPage>
  );
}
