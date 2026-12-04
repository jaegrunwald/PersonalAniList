import { tagBreakdown, tagShows } from "@/lib/stats";
import type { Entry } from "@/lib/types";
import { TagChart } from "./Charts";
import { TagShowsPanel } from "./TagShowsPanel";

/**
 * Clickable genre/studio chart plus the selected tag's shows. Runs on the server: only the
 * selected tag's shows are rendered into the panel, not the whole list.
 */
export function TagBreakdown({ entries, tagKey, param, selected, basePath, trim }: {
  entries: Entry[];
  tagKey: "genres" | "studios";
  param: "genre" | "studio";
  /** Raw ?genre= / ?studio= value (already URL-decoded by Next). */
  selected: string | string[] | undefined;
  /** Page path without query, used for the Clear link. */
  basePath: string;
  trim?: { top: number; bottom: number };
}) {
  const bars = tagBreakdown(entries, tagKey).filter((t) => t.count >= 2);
  const wanted = Array.isArray(selected) ? selected[0] : selected;
  // Only names that have a bar count as a selection; anything else is ignored.
  const active = bars.find((t) => t.name === wanted)?.name ?? null;

  if (!bars.length) return <p className="text-muted">Not enough scored shows yet.</p>;
  return (
    <>
      <TagChart data={bars} param={param} selected={active} trim={trim} />
      {active ? (
        <TagShowsPanel shows={tagShows(entries, tagKey, active)} clearHref={basePath} />
      ) : (
        <p className="mt-3 text-sm text-muted">Click a bar or a name to see its shows.</p>
      )}
    </>
  );
}
