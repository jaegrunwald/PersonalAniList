import type { Entry } from "./types";

// Pure functions: no database, no network. Everything here is unit-tested in stats.test.ts.

const isScored = (e: Entry) => e.score > 0; // MAL uses 0 for "no score"
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// ---------------------------------------------------------------------------
// 1. Your scores vs. the community mean
// ---------------------------------------------------------------------------

export interface ScoreDiff {
  entry: Entry;
  diff: number; // your score minus MAL mean
}

export interface ScoreVsMean {
  count: number;
  avgDiff: number; // > 0: you score more generously than MAL; < 0: harsher
  overrated: ScoreDiff[]; // shows you like much more than everyone else
  underrated: ScoreDiff[]; // shows you like much less than everyone else
}

export function scoreVsMean(entries: Entry[], top = 5): ScoreVsMean {
  const diffs = entries
    .filter((e) => isScored(e) && e.mean != null)
    .map((entry) => ({ entry, diff: entry.score - (entry.mean as number) }));

  const sorted = [...diffs].sort((a, b) => b.diff - a.diff);
  return {
    count: diffs.length,
    avgDiff: avg(diffs.map((d) => d.diff)),
    overrated: sorted.slice(0, top).filter((d) => d.diff > 0),
    underrated: sorted.slice(-top).reverse().filter((d) => d.diff < 0),
  };
}

// ---------------------------------------------------------------------------
// 2. Genre / studio breakdown weighted by your score
// ---------------------------------------------------------------------------

export interface TagStat {
  name: string;
  count: number;
  avgScore: number;
  /** Average of (score − your overall average), shrunk toward 0 for small samples. */
  weighted: number;
}

/**
 * Uses scores relative to *your* average so harsh and generous raters are comparable,
 * then divides by (count + k) instead of count so a genre with one 10/10 doesn't win.
 */
export function tagBreakdown(
  entries: Entry[],
  key: "genres" | "studios",
  k = 3,
): TagStat[] {
  const scored = entries.filter(isScored);
  if (scored.length === 0) return [];
  const userAvg = avg(scored.map((e) => e.score));

  const byTag = new Map<string, number[]>();
  for (const e of scored) {
    for (const tag of e[key]) {
      if (!byTag.has(tag)) byTag.set(tag, []);
      byTag.get(tag)!.push(e.score);
    }
  }

  return [...byTag.entries()]
    .map(([name, scores]) => ({
      name,
      count: scores.length,
      avgScore: avg(scores),
      weighted: scores.reduce((s, x) => s + (x - userAvg), 0) / (scores.length + k),
    }))
    .sort((a, b) => b.weighted - a.weighted);
}

export interface TagShows {
  name: string;
  /** Scored shows in this tag: the ones behind the bar. Same numbers as the tagBreakdown row. */
  count: number;
  avgScore: number;
  /** Your average over all scored shows (what tagBreakdown compares against). */
  userAvg: number;
  /** Highest score first, then by title. */
  scored: Entry[];
  /** In the tag but unscored, so they don't affect the bar. Sorted by title. */
  unscored: Entry[];
}

/** The shows that make up one genre/studio bar, split with the same scored rule as tagBreakdown. */
export function tagShows(entries: Entry[], key: "genres" | "studios", name: string): TagShows {
  const inTag = entries.filter((e) => e[key].includes(name));
  const byTitle = (a: Entry, b: Entry) => a.title.localeCompare(b.title);
  const scored = inTag.filter(isScored).sort((a, b) => b.score - a.score || byTitle(a, b));
  return {
    name,
    count: scored.length,
    avgScore: avg(scored.map((e) => e.score)),
    userAvg: avg(entries.filter(isScored).map((e) => e.score)),
    scored,
    unscored: inTag.filter((e) => !isScored(e)).sort(byTitle),
  };
}

/**
 * Keeps a long, sorted bar list readable: the top and bottom rows, plus `keep` (the selected
 * bar) wherever it falls, in the original order. Short lists are returned unchanged.
 */
export function trimBars<T extends { name: string }>(rows: T[], top: number, bottom: number, keep?: string | null): T[] {
  if (rows.length <= top + bottom) return rows;
  return rows.filter((row, i) => i < top || i >= rows.length - bottom || row.name === keep);
}

/** Axis range that always includes 0 and fits the data, with a little padding on each side. */
export function barDomain(values: number[], padFraction = 0.05): [number, number] {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const pad = (hi - lo || 1) * padFraction;
  return [lo < 0 ? lo - pad : 0, hi > 0 ? hi + pad : 0];
}

/** Round tick values (steps of 0.25, 0.5, 1, 2…) inside a domain, always including 0. */
export function barTicks([lo, hi]: [number, number], target = 8): number[] {
  const range = hi - lo;
  if (range <= 0) return [0];
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10];
  const step = steps.find((s) => range / s <= target) ?? steps.at(-1)!;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1000) / 1000 || 0);
  return ticks;
}

// ---------------------------------------------------------------------------
// 3. Watch time and timeline
// ---------------------------------------------------------------------------

export interface WatchTime {
  totalSeconds: number;
  byStatus: Record<string, number>; // seconds per list status
  timeline: { month: string; shows: number; seconds: number }[]; // completed shows by finish month
  undated: number; // completed shows without a finish date
  missingDuration: number; // entries with episodes watched but no known episode length
}

export function watchTime(entries: Entry[]): WatchTime {
  let totalSeconds = 0;
  let missingDuration = 0;
  let undated = 0;
  const byStatus: Record<string, number> = {};
  const months = new Map<string, { shows: number; seconds: number }>();

  for (const e of entries) {
    if (e.episodesWatched === 0) continue;
    if (!e.avgDurationSec) {
      missingDuration++;
      continue;
    }
    // Use episodes *watched* so dropped and in-progress shows count correctly.
    const seconds = e.episodesWatched * e.avgDurationSec;
    totalSeconds += seconds;
    byStatus[e.status] = (byStatus[e.status] ?? 0) + seconds;

    if (e.status === "completed") {
      // MAL dates may be "YYYY", "YYYY-MM" or "YYYY-MM-DD"; month precision is needed here.
      const month = e.finishDate && e.finishDate.length >= 7 ? e.finishDate.slice(0, 7) : null;
      if (!month) {
        undated++;
        continue;
      }
      const m = months.get(month) ?? { shows: 0, seconds: 0 };
      m.shows++;
      m.seconds += seconds;
      months.set(month, m);
    }
  }

  const timeline = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }));

  return { totalSeconds, byStatus, timeline, undated, missingDuration };
}

// ---------------------------------------------------------------------------
// 4. Drop rate
// ---------------------------------------------------------------------------

export interface DropRate {
  name: string;
  dropped: number;
  decided: number; // completed + dropped
  rate: number | null; // null when decided < minSample
}

/** Groups shows into length buckets. Movies get their own bucket. */
export function episodeBucket(e: Entry): string {
  if (e.mediaType === "movie") return "Movies";
  const n = e.numEpisodes;
  if (!n) return "Unknown length";
  if (n <= 13) return "1–13 eps";
  if (n <= 26) return "14–26 eps";
  return "27+ eps";
}

const BUCKET_ORDER = ["Movies", "1–13 eps", "14–26 eps", "27+ eps", "Unknown length"];

/**
 * rate = dropped / (completed + dropped). Watching, on-hold and plan-to-watch are
 * excluded because those shows haven't been decided yet.
 */
export function dropRates(
  entries: Entry[],
  groupBy: "genre" | "length",
  minSample = 5,
): DropRate[] {
  const groups = new Map<string, { dropped: number; decided: number }>();
  for (const e of entries) {
    if (e.status !== "completed" && e.status !== "dropped") continue;
    const keys = groupBy === "genre" ? e.genres : [episodeBucket(e)];
    for (const key of keys) {
      const g = groups.get(key) ?? { dropped: 0, decided: 0 };
      g.decided++;
      if (e.status === "dropped") g.dropped++;
      groups.set(key, g);
    }
  }

  const rows = [...groups.entries()].map(([name, g]) => ({
    name,
    ...g,
    rate: g.decided >= minSample ? g.dropped / g.decided : null,
  }));

  if (groupBy === "length") {
    return rows.sort((a, b) => BUCKET_ORDER.indexOf(a.name) - BUCKET_ORDER.indexOf(b.name));
  }
  // Genres: highest reliable rates first, too-small samples last.
  return rows.sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.decided - a.decided);
}

// ---------------------------------------------------------------------------
// 5. Friend comparison
// ---------------------------------------------------------------------------

export interface SharedShow {
  a: Entry;
  b: Entry;
  diff: number; // a.score − b.score (both scored)
}

export interface Comparison {
  sharedCount: number; // shows both have started or finished
  scoredBoth: SharedShow[];
  /** Pearson correlation of scores; null when too few shared shows or no variance. */
  correlation: number | null;
  meanAbsDiff: number | null; // average points apart
  aLovedBHated: SharedShow[]; // largest a − b
  bLovedAHated: SharedShow[]; // largest b − a
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2 || n !== ys.length) return null;
  const mx = avg(xs);
  const my = avg(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null; // someone gave every shared show the same score
  return num / Math.sqrt(dx * dy);
}

export function compare(a: Entry[], b: Entry[], minForCorrelation = 8, top = 5): Comparison {
  const started = (e: Entry) => e.status !== "plan_to_watch";
  const bById = new Map(b.filter(started).map((e) => [e.animeId, e]));

  const shared = a.filter(started).flatMap((ea) => {
    const eb = bById.get(ea.animeId);
    return eb ? [{ a: ea, b: eb }] : [];
  });

  const scoredBoth = shared
    .filter((s) => isScored(s.a) && isScored(s.b))
    .map((s) => ({ ...s, diff: s.a.score - s.b.score }));

  const correlation =
    scoredBoth.length >= minForCorrelation
      ? pearson(
          scoredBoth.map((s) => s.a.score),
          scoredBoth.map((s) => s.b.score),
        )
      : null;

  const byDiff = [...scoredBoth].sort((x, y) => y.diff - x.diff);
  return {
    sharedCount: shared.length,
    scoredBoth,
    correlation,
    meanAbsDiff: scoredBoth.length ? avg(scoredBoth.map((s) => Math.abs(s.diff))) : null,
    aLovedBHated: byDiff.slice(0, top).filter((s) => s.diff > 0),
    bLovedAHated: byDiff.slice(-top).reverse().filter((s) => s.diff < 0),
  };
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

export function formatDuration(seconds: number): string {
  const hours = seconds / 3600;
  if (hours < 48) return `${hours.toFixed(1)} hours`;
  return `${(hours / 24).toFixed(1)} days`;
}
