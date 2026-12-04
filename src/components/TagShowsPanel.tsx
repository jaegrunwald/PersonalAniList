import Link from "next/link";
import type { TagShows } from "@/lib/stats";
import type { Entry, ListStatus } from "@/lib/types";
import { ShowRow } from "./ui";

const STATUS_LABELS: Record<ListStatus, string> = {
  watching: "Watching",
  completed: "Completed",
  on_hold: "On hold",
  dropped: "Dropped",
  plan_to_watch: "Plan to watch",
};

function detail(entry: Entry) {
  return [
    entry.score > 0 ? `you ${entry.score}` : null,
    `MAL ${entry.mean?.toFixed(2) ?? "—"}`,
    STATUS_LABELS[entry.status],
  ].filter(Boolean).join(" · ");
}

/** Server-rendered list of the shows behind one selected genre/studio bar. */
export function TagShowsPanel({ shows, clearHref }: { shows: TagShows; clearHref: string }) {
  return (
    <section aria-labelledby="tag-shows-heading" aria-live="polite" className="mt-6 border-t border-line pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 id="tag-shows-heading" className="font-semibold">
          {shows.name}: {shows.count} scored {shows.count === 1 ? "show" : "shows"}, avg {shows.avgScore.toFixed(1)}{" "}
          <span className="font-normal text-muted">(your overall avg {shows.userAvg.toFixed(2)})</span>
        </h3>
        <Link href={clearHref} scroll={false} className="rounded-md border border-line px-3 py-1 text-sm hover:bg-line/40">
          Clear
        </Link>
      </div>

      <ul className="mt-3 divide-y divide-line">
        {shows.scored.map((entry) => <ShowRow key={entry.animeId} entry={entry} detail={detail(entry)} />)}
      </ul>

      {shows.unscored.length > 0 && (
        <>
          <h4 className="mt-5 text-sm font-medium text-muted">
            Not scored ({shows.unscored.length}) · these don&apos;t affect the bar
          </h4>
          <ul className="mt-2 divide-y divide-line">
            {shows.unscored.map((entry) => <ShowRow key={entry.animeId} entry={entry} detail={detail(entry)} />)}
          </ul>
        </>
      )}
    </section>
  );
}
