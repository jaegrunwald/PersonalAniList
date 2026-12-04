"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ListStatus } from "@/lib/types";

export type ListStatusFilter = "all" | ListStatus;
export type ListSort = "title" | "score" | "updated";

const tabs: { value: ListStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "watching", label: "Watching" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "dropped", label: "Dropped" },
  { value: "plan_to_watch", label: "Plan to Watch" },
];

export function ListStatusTabs({ status, sort, counts }: {
  status: ListStatusFilter;
  sort: ListSort;
  counts: Record<ListStatusFilter, number>;
}) {
  // Link back to whichever page hosts the editor (currently /list).
  const pathname = usePathname();
  return (
    <nav aria-label="MyAnimeList statuses" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const params = new URLSearchParams();
        if (tab.value !== "all") params.set("status", tab.value);
        if (sort !== "title") params.set("sort", sort);
        const href = `${pathname}${params.size ? `?${params}` : ""}`;
        const active = status === tab.value;
        return (
          <Link
            key={tab.value}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm ${active ? "border-foreground font-medium text-foreground" : "border-transparent text-muted hover:border-line hover:text-foreground"}`}
          >
            {tab.label} ({counts[tab.value]})
          </Link>
        );
      })}
    </nav>
  );
}
