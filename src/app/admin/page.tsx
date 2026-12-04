import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ModerationQueue } from "@/components/admin/moderation-queue";
import { listAdminItems } from "@/lib/admin/items";
import { requireAdminSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import type { ListingStatus } from "@/lib/lend/types";

export const metadata: Metadata = {
  title: "Admin moderation",
  robots: { index: false, follow: false },
};

const TABS: { value: ListingStatus; label: string }[] = [
  { value: "pending_review", label: "Pending review" },
  { value: "live", label: "Live" },
  { value: "paused", label: "Paused" },
  { value: "rejected", label: "Rejected" },
];

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-16">
      <h1 className="type-condensed text-5xl font-extrabold">Listing moderation</h1>
      <p className="mt-2 text-ink-soft">Review owner submissions before they appear in search.</p>

      <Suspense
        fallback={<div aria-busy="true" className="mt-8 h-64 animate-pulse rounded-card bg-plate" />}
      >
        <AdminContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const [, params] = await Promise.all([requireAdminSession("/admin"), searchParams]);
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const status: ListingStatus = TABS.find((t) => t.value === rawStatus)?.value ?? "pending_review";
  const { items, error } = await listAdminItems(status);

  return (
    <div className="mt-6 space-y-6">
      <nav aria-label="Moderation status" className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = tab.value === status;
          return (
            <Link
              key={tab.value}
              href={tab.value === "pending_review" ? "/admin" : `/admin?status=${tab.value}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
                active ? "border-ink bg-ink text-paper" : "border-rule text-ink hover:border-ink",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <ModerationQueue items={items} loadError={error} />
    </div>
  );
}
