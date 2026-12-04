import { firstName, formatINR } from "./format";
import {
  DISPUTE_HOURS,
  LATE_FEE_MULTIPLIER,
  OWNER_STRIKE_LIMIT,
  PAYMENT_WINDOW_MINUTES,
  PICKUP_LEAD_HOURS,
  REQUEST_EXPIRY_HOURS,
} from "./pricing";
import type { Item } from "./types";

/**
 * Renters' questions, answered from the PRD rules in src/lib/pricing.ts. Plain text (no markup), so the
 * same words go on the page and into the FAQPage structured data. With `item`, answers name that
 * listing's owner, area and delivery fee.
 *
 * Deposits, fees, cancelling and late returns are on the "Pricing, plainly" box and the item page's
 * "Before you book"; these cover what those don't.
 */
export type Faq = { id: string; question: string; answer: string };

export function renterFaqs(item?: Item): Faq[] {
  const owner = item ? firstName(item.owner.name) : "the owner";
  return [
    {
      id: "how",
      question: "How does booking work?",
      answer: `Pick your dates and send a request; you don't pay anything yet. ${item ? owner : "The owner"} says yes or no within ${REQUEST_EXPIRY_HOURS} hours. Once they say yes, you have ${PAYMENT_WINDOW_MINUTES} minutes to pay, and pickup is at least ${PICKUP_LEAD_HOURS} hours after that.`,
    },
    {
      id: "first-booking",
      question: "What do I need before my first booking?",
      answer:
        "A GearLoop account with a confirmed email, and your mobile number confirmed with a one-time code, so the owner can reach you after you pay. You add the number when you book for the first time.",
    },
    {
      id: "owners",
      question: "Who am I renting from?",
      answer:
        "People in Ahmedabad lending gear they own, not a shop. Owners with the Verified owner mark have confirmed their ID. Every owner's rating and number of rentals is on their listings.",
    },
    {
      id: "handover",
      question: "How do pickup and return work?",
      answer:
        (item
          ? `You collect it from ${owner} in ${item.area}` +
            (item.deliveryFee === null ? ", who doesn't deliver." : `, or ${owner} delivers it for ${formatINR(item.deliveryFee)}.`)
          : "You collect it from the owner's area, or have it delivered when the owner offers that.") +
        " You get the owner's phone number once you pay, to agree a time. At pickup and at return, both of you take photos of the item in the app, so its condition is on record.",
    },
    {
      id: "not-working",
      question: "What if it doesn't work, or something breaks?",
      answer: `Check it at pickup: if something doesn't work, say so before you take it and show it in the pickup photos. If something breaks while you have it, tell the owner straight away. Either of you can report damage or missing parts within ${DISPUTE_HOURS} hours of the return, with photos, and GearLoop decides how much of the deposit the owner keeps.`,
    },
    {
      id: "owner-cancels",
      question: "What if the owner cancels?",
      answer: `You get everything back: rent, fee and deposit. The owner gets a strike, and ${OWNER_STRIKE_LIMIT} strikes take their listings down.`,
    },
    {
      id: "longer",
      question: "Can I keep it longer?",
      answer: `Ask ${owner} before your return date. Extending in the app is coming; until then, a return later than agreed costs ${LATE_FEE_MULTIPLIER}× the 1-day rate for each extra day, taken from the deposit.`,
    },
    {
      id: "off-platform",
      question: "Can I pay the owner directly?",
      answer:
        "No. Pay only through GearLoop: that's what holds your deposit, makes refunds possible and keeps the condition photos. If an owner asks for money outside GearLoop, use Report this listing.",
    },
  ];
}
