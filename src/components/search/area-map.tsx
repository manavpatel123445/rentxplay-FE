import Link from "next/link";
import { cn } from "@/lib/cn";

type MapArea = { name: string; count: number };

/**
 * Where each area sits on the drawn map, as % of the map's width and height. Roughly true to the
 * city (Bopal far west, Thaltej north, Maninagar across the Sabarmati) but spread on a loose grid so
 * the name chips never collide, even on a phone: a sketch, not to scale. Real centres are in
 * `AREA_CENTRES` (src/lib/geo.ts); an area missing here is simply not drawn (the list still has it).
 */
const PLACES: Record<string, { x: number; y: number }> = {
  Thaltej: { x: 20, y: 14 },
  Navrangpura: { x: 60, y: 14 },
  Bodakdev: { x: 17, y: 37 },
  Vastrapur: { x: 55, y: 37 },
  Bopal: { x: 12, y: 60 },
  Satellite: { x: 43, y: 60 },
  "Prahlad Nagar": { x: 28, y: 83 },
  Maninagar: { x: 80, y: 83 },
};

/**
 * A hand-drawn style map of the areas that have gear, each a chip with its item count.
 * Give `hrefFor` for links (home page) or `onSelect` for buttons (the search bar's area picker).
 * Drawn shapes stretch with the box (the SVG ignores aspect ratio); chips and labels are HTML,
 * so text never distorts and every area is a real, focusable control.
 */
export function AreaMap({
  areas,
  selected,
  nearYou,
  hrefFor,
  onSelect,
  className,
}: {
  areas: MapArea[];
  selected?: string | null;
  nearYou?: string | null;
  hrefFor?: (name: string) => string;
  onSelect?: (name: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-card border border-rule bg-paper", className)}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {/* Sabarmati river. */}
        <path d="M80 -2 C 75 30, 71 62, 64 102" fill="none" stroke="var(--color-action-wash)" strokeWidth="7" />
        <path d="M80 -2 C 75 30, 71 62, 64 102" fill="none" stroke="var(--color-action)" strokeOpacity=".25" strokeWidth=".6" vectorEffect="non-scaling-stroke" />
        {/* SG Highway and one cross road, unlabelled: labels would sit under the chips on a phone. */}
        <path d="M33 -2 L 29 102" fill="none" stroke="var(--color-rule)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M-2 47 C 30 44, 60 49, 102 45" fill="none" stroke="var(--color-rule)" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden className="absolute top-[30%] left-[74%] -rotate-[78deg] font-mono text-[10px] text-action">
        Sabarmati
      </span>

      <ul aria-label="Areas on the map">
        {areas.map((area) => {
          const place = PLACES[area.name];
          if (!place) return null;
          const isSelected = selected === area.name;
          const label = `${area.name}, ${area.count} ${area.count === 1 ? "item" : "items"}${area.name === nearYou ? ", near you" : ""}`;
          const chip = cn(
            "flex min-h-6 items-center gap-1 rounded-full border py-1 pr-1 pl-2 text-[11px] font-semibold whitespace-nowrap transition-colors sm:gap-1.5 sm:pl-2.5 sm:text-xs",
            isSelected ? "border-ink bg-ink text-paper" : "border-rule bg-card text-ink hover:border-ink",
          );
          const content = (
            <>
              {area.name === nearYou && <span aria-hidden className="size-1.5 rounded-full bg-action" />}
              {area.name}
              <span
                aria-hidden
                className={cn(
                  "grid min-w-4 place-items-center rounded-full px-1 font-mono text-[10px] sm:min-w-5 sm:text-[11px]",
                  isSelected ? "bg-paper text-ink" : "bg-plate",
                )}
              >
                {area.count}
              </span>
            </>
          );
          return (
            <li
              key={area.name}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${place.x}%`, top: `${place.y}%` }}
            >
              {hrefFor ? (
                <Link href={hrefFor(area.name)} aria-label={label} className={chip}>
                  {content}
                </Link>
              ) : (
                <button type="button" aria-label={label} aria-pressed={isSelected} onClick={() => onSelect?.(area.name)} className={chip}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="absolute right-2 bottom-1.5 font-mono text-[10px] text-ink-soft">Not to scale</p>
    </div>
  );
}
