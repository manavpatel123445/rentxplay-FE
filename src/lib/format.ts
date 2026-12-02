const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount: number) {
  return inr.format(amount);
}

const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-12" -> "12 Dec" (parsed as UTC so the day never shifts). */
/** "Aarav S." -> "Aarav". Owners show by first name on listings. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function formatShortDate(iso: string) {
  return shortDate.format(new Date(`${iso}T00:00:00Z`));
}

/** 4.8 -> "4.8 ★"; null (no reviews yet) -> "New". */
export function formatRating(rating: number | null) {
  return rating === null ? "New" : `${rating.toFixed(1)} ★`;
}

/** 0.4 -> "Under 1 km", 3.44 -> "3.4 km". */
export function formatKm(km: number) {
  return km < 1 ? "Under 1 km" : `${km.toFixed(1)} km`;
}
