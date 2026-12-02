import { cn } from "@/lib/cn";

/**
 * The box of a text field: card fill, rule border, ink-soft on hover, and on focus a teal border
 * with a soft ring (red when the field has an error). Works on a wrapper around an <input>
 * (TextField) or on a <textarea> itself, since :focus-within matches the focused element too.
 * The global :focus-visible outline is turned off on the element that gets focus, because this ring replaces it.
 */
export function fieldBox(error?: boolean) {
  return cn(
    "rounded-input border bg-card transition-[border-color,box-shadow] duration-150 focus-within:ring-4",
    error
      ? "border-booked focus-within:border-booked focus-within:ring-booked/15"
      : "border-rule hover:border-ink-soft focus-within:border-action focus-within:ring-action/15",
  );
}
