"use client";

import { AnimatePresence, motion, type Variants } from "motion/react";
import Image from "next/image";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { RangeCalendar, type Range } from "@/components/items/range-calendar";
import { Button, buttonStyles } from "@/components/ui/button";
import { ArrowIcon, CalendarIcon, LocateIcon, PinIcon, SearchIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { localTodayISO } from "@/lib/dates";
import { formatINR, formatShortDate } from "@/lib/format";
import { MAX_RENTAL_DAYS } from "@/lib/pricing";
import { AreaMap } from "./area-map";
import { useSavedDates, writeSavedDates } from "./saved-dates";
import { useLocationArea, type LocateStatus } from "./use-location-area";
import { itemPhoto } from "@/lib/item-photo";
import { duration, ease, spring } from "@/lib/motion";

/** What the search box needs to know about an item. Comes from the server (later: GET /items). */
export type Suggestion = {
  id: string;
  title: string;
  categoryName: string;
  area: string;
  dayPrice: number;
  weekRate: number;
  popular: boolean;
  photoUrl: string | null;
};

type Props = {
  suggestions: Suggestion[];
  categories: { slug: string; name: string }[];
  /** Neighbourhoods with how many items each has. */
  areas: { name: string; count: number }[];
  city: string;
  /** Item title shown as an example in the empty field. The parent changes it over time. Without one, a plain hint shows. */
  example?: string;
  /** What the page already searched for (/search), so the bar opens showing it. Dates only when valid. */
  initial?: { query?: string; area: string | null; dates?: { from: string; to: string } };
  /** Show the drawn map in the area panel. Off where the page already shows one right below (home). */
  areaMap?: boolean;
};

const MAX_RESULTS = 5;

const MotionLink = motion.create(Link);

const panelMotion = {
  initial: { opacity: 0, y: -8, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.98 },
  transition: spring.snap,
} as const;

const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.035 } } };
const row: Variants = { hidden: { opacity: 0, y: 6 }, shown: { opacity: 1, y: 0 } };

/**
 * S01 search, in the shape of a Google search bar: item, area, dates, search.
 * Focus opens live suggestions; the area button lists neighbourhoods; the dates button opens
 * the same calendar as the item page.
 * It is still a GET form to /search, so it works before JavaScript loads.
 */
export function HeroSearch({ suggestions, categories, areas, city, example, initial, areaMap = true }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const datesButtonRef = useRef<HTMLButtonElement>(null);
  const areaButtonRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState(initial?.query ?? "");
  const [panel, setPanel] = useState<"none" | "suggest" | "area" | "dates">("none");
  const areaNames = areas.map((a) => a.name);
  const { area, nearYou, status: locateStatus, locate, choose } = useLocationArea(areaNames, initial?.area);
  const savedDates = useSavedDates();
  const [active, setActive] = useState(-1);
  const [localRange, setLocalRange] = useState<Range>(initial?.dates ?? { from: null, to: null });
  const [partialFrom, setPartialFrom] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const range: Range =
    initial !== undefined
      ? localRange
      : partialFrom
        ? { from: partialFrom, to: null }
        : (savedDates ?? { from: null, to: null });

  function handleRangeChange(next: Range) {
    if (initial !== undefined) setLocalRange(next);
    if (next.from && !next.to) {
      if (initial === undefined) setPartialFrom(next.from);
      return;
    }
    if (initial === undefined) setPartialFrom(null);
    if (next.from && next.to) writeSavedDates({ from: next.from, to: next.to });
    else writeSavedDates(null);
  }

  // Close the open panel on a click or tap anywhere outside the form.
  useEffect(() => {
    if (panel === "none") return;
    const onDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node && formRef.current?.contains(event.target))) setPanel("none");
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [panel]);

  const q = query.trim().toLowerCase();
  const matches = q
    ? suggestions.filter((s) => `${s.title} ${s.categoryName}`.toLowerCase().includes(q)).slice(0, MAX_RESULTS)
    : suggestions.filter((s) => s.popular).slice(0, 4);

  const dates = range.from && range.to ? { from: range.from, to: range.to } : null;
  const itemHref = (itemId: string) => (dates ? `/items/${itemId}?from=${dates.from}&to=${dates.to}` : `/items/${itemId}`);
  const searchHref = (extra: Record<string, string> = {}) => {
    const params = new URLSearchParams(extra);
    if (query.trim()) params.set("q", query.trim());
    if (area) params.set("area", area);
    if (dates) {
      params.set("from", dates.from);
      params.set("to", dates.to);
    }
    const qs = params.toString();
    return qs ? `/search?${qs}` : "/search";
  };

  const options = [...matches.map((s) => itemHref(s.id)), ...(q ? [searchHref()] : [])];
  const showSuggest = panel === "suggest";

  function close() {
    setPanel("none");
    setActive(-1);
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setPanel("suggest");
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (event.key === "Enter" && showSuggest && active >= 0 && options[active]) {
      event.preventDefault();
      close();
      router.push(options[active]);
    }
  }

  // <Form> (next/form) does the navigation: it builds /search?… from the fields, goes there
  // client-side and prefetches the page while the bar is on screen. Here we only close the panels.
  function onSubmit() {
    if (dates) writeSavedDates(dates);
    close();
  }

  function openArea() {
    setActive(-1);
    setPanel((p) => (p === "area" ? "none" : "area"));
  }

  function chooseArea(name: string | null) {
    choose(name);
    close();
    areaButtonRef.current?.focus();
  }

  function locateMe() {
    locate(() => {
      close();
      areaButtonRef.current?.focus();
    });
  }

  function openDates() {
    setToday((t) => t ?? localTodayISO());
    setActive(-1);
    setPanel((p) => (p === "dates" ? "none" : "dates"));
  }

  const datesLabel = dates
    ? `${formatShortDate(dates.from)} to ${formatShortDate(dates.to)}`
    : range.from
      ? `${formatShortDate(range.from)} to …`
      : "Add dates";

  return (
    <Form
      ref={formRef}
      action="/search"
      role="search"
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key === "Escape" && panel !== "none") {
          // Focus goes back to the control that opened the panel.
          if (panel === "dates") datesButtonRef.current?.focus();
          if (panel === "area") areaButtonRef.current?.focus();
          close();
        }
      }}
      onBlur={(event) => {
        // Tabbing out of the form closes the panel; moving inside it does not.
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
      className="relative"
    >
      <div className="flex flex-col gap-1 rounded-input border-2 border-ink bg-card p-2 transition-[border-color,box-shadow] duration-200 focus-within:border-action focus-within:ring-4 focus-within:ring-action/15 sm:flex-row sm:items-center sm:pl-5">
        <div
          // A click on the icon or the padding still puts the cursor in the field.
          onMouseDown={(event) => {
            if (event.target !== inputRef.current) {
              event.preventDefault();
              inputRef.current?.focus();
            }
          }}
          className="flex min-w-0 flex-1 cursor-text items-center gap-3 px-3 sm:px-0"
        >
          <SearchIcon className="size-6 shrink-0 text-ink-soft" />
          <label htmlFor={`${id}-q`} className="sr-only">
            What do you want to rent?
          </label>
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              id={`${id}-q`}
              name="q"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(-1);
                setPanel("suggest");
              }}
              onFocus={() => setPanel("suggest")}
              onKeyDown={onInputKeyDown}
              autoComplete="off"
              role="combobox"
              aria-expanded={showSuggest}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={showSuggest && active >= 0 ? `${id}-opt-${active}` : undefined}
              // The bar around this field draws the focus ring, so the field drops the global outline
              // (`!` because the global :focus-visible rule sits outside Tailwind's layers).
              className="h-12 w-full bg-transparent text-lg text-ink outline-none focus-visible:outline-none!"
            />
            {query === "" && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-lg whitespace-nowrap text-ink-soft"
              >
                {example ? (
                  <>
                    Try&nbsp;
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={example}
                        initial={{ y: "110%", opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: "-110%", opacity: 0 }}
                        transition={spring.slide}
                        className="truncate font-semibold text-ink"
                      >
                        {example}
                      </motion.span>
                    </AnimatePresence>
                  </>
                ) : (
                  "Try PS5, camera, drone…"
                )}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-t border-rule pt-2 sm:flex-nowrap sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2">
          <button
            ref={areaButtonRef}
            type="button"
            onClick={openArea}
            aria-expanded={panel === "area"}
            aria-controls={`${id}-area`}
            className={cn(
              "flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full px-4 text-left transition-colors hover:bg-plate sm:max-w-40 sm:flex-none",
              panel === "area" && "bg-plate",
            )}
          >
            <PinIcon className={cn("size-5 shrink-0", area && area === nearYou ? "text-action" : "text-ink-soft")} />
            <span className="min-w-0 leading-tight">
              <span className="block text-xs text-ink-soft">{area && area === nearYou ? "Near you" : "Area"}</span>
              {/* Keyed by area: the new name slides in when it changes, so an automatic pick is noticed. */}
              <motion.span
                key={area ?? "anywhere"}
                // With `initial`, the area comes from the URL or a pick in the list, never automatically: no slide needed.
                initial={initial ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: duration.base, ease: ease.out }}
                className={cn("block truncate text-sm font-semibold", !area && "text-ink-soft")}
              >
                {area ?? "Anywhere"}
              </motion.span>
            </span>
          </button>
          <button
            ref={datesButtonRef}
            type="button"
            onClick={openDates}
            aria-expanded={panel === "dates"}
            aria-controls={`${id}-dates`}
            className={cn(
              "flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full px-4 text-left transition-colors hover:bg-plate sm:min-w-40 sm:flex-none",
              panel === "dates" && "bg-plate",
            )}
          >
            <CalendarIcon className="size-5 shrink-0 text-ink-soft" />
            <span className="min-w-0 leading-tight">
              <span className="block text-xs text-ink-soft">Dates</span>
              {/* Chosen dates read like a stamped ticket; "Add dates" stays in the body font. */}
              <span
                className={cn(
                  "block truncate text-sm font-semibold",
                  dates || range.from ? "font-mono" : "text-ink-soft",
                )}
              >
                {datesLabel}
              </span>
            </span>
          </button>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.95 }}
            className={cn(buttonStyles({ size: "lg" }), "w-full shrink-0 sm:w-auto")}
          >
            <SearchIcon className="size-5 sm:hidden" />
            Search
          </motion.button>
        </div>
      </div>

      {/* Sent only when set, so an empty search has a clean URL. */}
      <input type="hidden" name="from" value={dates?.from ?? ""} disabled={!dates} />
      <input type="hidden" name="to" value={dates?.to ?? ""} disabled={!dates} />
      <input type="hidden" name="area" value={area ?? ""} disabled={!area} />

      <AnimatePresence>
        {showSuggest && (
          <motion.div
            key="suggest"
            {...panelMotion}
            style={{ originY: 0 }}
            className="absolute inset-x-0 top-full z-30 mt-2 rounded-card border border-rule bg-card p-2"
          >
            <p className="px-3 pt-2 pb-1 text-xs font-semibold text-ink-soft">
              {q ? (matches.length ? "Items" : `No item names match “${query.trim()}”`) : "Popular right now"}
            </p>
            <motion.div
              id={listId}
              role="listbox"
              aria-label="Suggestions"
              variants={list}
              initial="hidden"
              animate="shown"
            >
              {matches.map((s, index) => (
                <MotionLink
                  key={s.id}
                  id={`${id}-opt-${index}`}
                  href={itemHref(s.id)}
                  role="option"
                  aria-selected={active === index}
                  variants={row}
                  onMouseEnter={() => setActive(index)}
                  onClick={close}
                  className={cn("flex items-center gap-3 rounded-card px-2 py-2", active === index && "bg-plate")}
                >
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-card bg-plate">
                    <Image src={itemPhoto(s)} alt="" fill unoptimized sizes="48px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      <Highlight text={s.title} query={query.trim()} />
                    </span>
                    <span className="block truncate text-sm text-ink-soft">
                      {s.categoryName} in {s.area}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <span className="type-price text-lg">{formatINR(s.dayPrice)}</span>
                    <span className="text-ink-soft"> a day</span>
                  </span>
                </MotionLink>
              ))}
              {q && (
                <MotionLink
                  id={`${id}-opt-${matches.length}`}
                  href={searchHref()}
                  role="option"
                  aria-selected={active === matches.length}
                  variants={row}
                  onMouseEnter={() => setActive(matches.length)}
                  onClick={close}
                  className={cn(
                    "flex items-center gap-3 rounded-card px-2 py-2 text-action",
                    active === matches.length && "bg-action-wash",
                  )}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-card bg-action-wash">
                    <SearchIcon className="size-5" />
                  </span>
                  <span className="flex-1 font-semibold">Search everything for “{query.trim()}”</span>
                  <ArrowIcon className="size-5 shrink-0" />
                </MotionLink>
              )}
            </motion.div>

            {(!q || matches.length === 0) && (
              <div className="mt-2 border-t border-rule px-3 pt-3 pb-2">
                <p className="text-xs font-semibold text-ink-soft">Browse by category</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Link
                      key={c.slug}
                      href={searchHref({ category: c.slug })}
                      onClick={close}
                      className="inline-flex h-9 items-center rounded-full border border-rule px-3.5 text-sm font-medium hover:border-ink"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {panel === "area" && (
          <motion.div
            key="area"
            id={`${id}-area`}
            role="dialog"
            aria-label="Choose an area"
            {...panelMotion}
            style={{ originY: 0 }}
            className="absolute inset-x-0 top-full z-30 mt-2 rounded-card border border-rule bg-card p-2 sm:left-auto sm:w-[26rem]"
          >
            <button
              type="button"
              onClick={locateMe}
              disabled={locateStatus === "locating"}
              aria-describedby={`${id}-locate-note`}
              className="flex w-full items-start gap-3 rounded-card px-3 py-2.5 text-left text-action hover:bg-action-wash disabled:cursor-wait"
            >
              <LocateIcon
                className={cn("mt-0.5 size-5 shrink-0", locateStatus === "locating" && "animate-pulse motion-reduce:animate-none")}
              />
              <span className="min-w-0">
                <span className="block font-semibold">{locateStatus === "locating" ? "Finding you…" : "Use my location"}</span>
                <span
                  id={`${id}-locate-note`}
                  role={locateStatus === "denied" || locateStatus === "outside" || locateStatus === "unavailable" ? "alert" : undefined}
                  className={cn(
                    "block text-xs",
                    locateStatus === "denied" || locateStatus === "outside" || locateStatus === "unavailable"
                      ? "text-booked-ink"
                      : "text-ink-soft",
                  )}
                >
                  {locateNote(locateStatus, nearYou, city)}
                </span>
              </span>
            </button>
            <p className="mt-1 border-t border-rule px-3 pt-3 pb-2 text-xs font-semibold text-ink-soft">Areas of {city}</p>
            {/* The same areas on a drawn map; the list below stays for "Anywhere" and screen readers. */}
            {areaMap && (
              <AreaMap
                areas={areas}
                selected={area}
                nearYou={nearYou}
                onSelect={(name) => chooseArea(name)}
                className="mx-1 mb-2 aspect-[4/3]"
              />
            )}
            <motion.ul variants={list} initial="hidden" animate="shown" className="max-h-56 overflow-y-auto">
              {[{ name: null, count: suggestions.length }, ...areas].map((a) => {
                const selected = area === a.name;
                return (
                  <motion.li key={a.name ?? "any"} variants={row}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => chooseArea(a.name)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-card px-3 py-2.5 text-left hover:bg-plate",
                        selected && "bg-action-wash font-semibold text-action hover:bg-action-wash",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {a.name ?? `Anywhere in ${city}`}
                        {a.name && a.name === nearYou && (
                          <span className="rounded-full bg-ok-wash px-2 py-0.5 text-xs font-semibold text-ok-ink">Near you</span>
                        )}
                      </span>
                      <span className="shrink-0 text-sm font-normal text-ink-soft">
                        {a.count} {a.count === 1 ? "item" : "items"}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </motion.ul>
          </motion.div>
        )}

        {panel === "dates" && today && (
          <motion.div
            key="dates"
            id={`${id}-dates`}
            role="dialog"
            aria-label="Pickup and return dates"
            {...panelMotion}
            style={{ originY: 0 }}
            className="absolute inset-x-0 top-full z-30 mt-2 rounded-card border border-rule bg-card p-4 sm:left-auto sm:w-[360px]"
          >
            <RangeCalendar
              today={today}
              value={range}
              onChange={handleRangeChange}
              unavailable={[]}
              minDays={1}
              maxDays={MAX_RENTAL_DAYS}
            />
            <div className="mt-3 flex justify-end">
              <Button
                type="button"
                onClick={() => {
                  close();
                  datesButtonRef.current?.focus();
                }}
              >
                {dates ? "Use these dates" : "Close"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Form>
  );
}

/** Marks the part of a title that matches what was typed. */
function Highlight({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-card bg-tag-wash text-ink">{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/** One line under "Use my location": what it does, or what went wrong and what to do instead. */
function locateNote(status: LocateStatus, nearYou: string | null, city: string) {
  switch (status) {
    case "found":
      return nearYou ? `Your nearest area is ${nearYou}.` : "Found you.";
    case "denied":
      return "Location is blocked for this site. Allow it in your browser settings, or pick an area below.";
    case "outside":
      return `You seem to be outside ${city}. GearLoop is only in ${city} for now, so pick an area below.`;
    case "unavailable":
      // The site has permission but the device couldn't work out a position (macOS: kCLErrorLocationUnknown).
      // Phones need location (GPS) on; computers find themselves from nearby Wi-Fi networks.
      return "Your device couldn't work out where you are. Check that location and Wi-Fi are on, or pick an area below.";
    default:
      return "Picks your nearest area. Only the area name is kept on this device.";
  }
}
