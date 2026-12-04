import { test } from "node:test";
import assert from "node:assert/strict";
import type { Entry } from "./types";
import { scoreVsMean, tagBreakdown, tagShows, trimBars, barDomain, barTicks, watchTime, dropRates, compare, pearson } from "./stats";

let nextId = 1;
function entry(over: Partial<Entry> = {}): Entry {
  return {
    animeId: nextId++,
    title: "Show",
    picture: null,
    mean: 7.5,
    genres: ["Action"],
    studios: ["Bones"],
    numEpisodes: 12,
    avgDurationSec: 1440, // 24 min
    mediaType: "tv",
    status: "completed",
    score: 8,
    episodesWatched: 12,
    finishDate: "2025-03-14",
    ...over,
  };
}

test("scoreVsMean ignores unscored shows and shows without a mean", () => {
  const r = scoreVsMean([
    entry({ score: 10, mean: 7 }), // +3
    entry({ score: 5, mean: 8 }), // -3
    entry({ score: 0, mean: 9 }), // unscored, ignored
    entry({ score: 9, mean: null }), // no mean, ignored
  ]);
  assert.equal(r.count, 2);
  assert.equal(r.avgDiff, 0);
  assert.equal(r.overrated[0].diff, 3);
  assert.equal(r.underrated[0].diff, -3);
});

test("tagBreakdown shrinks single-show genres toward zero", () => {
  const entries = [
    entry({ genres: ["Romance"], score: 10 }),
    ...Array.from({ length: 6 }, () => entry({ genres: ["Action"], score: 9 })),
    ...Array.from({ length: 6 }, () => entry({ genres: ["Comedy"], score: 6 })),
  ];
  const stats = tagBreakdown(entries, "genres", 3);
  const romance = stats.find((s) => s.name === "Romance")!;
  const action = stats.find((s) => s.name === "Action")!;
  assert.equal(romance.avgScore, 10);
  // Romance has the highest raw average but only one show, so Action ranks first.
  assert.equal(stats[0].name, "Action");
  assert.ok(action.weighted > romance.weighted);
  assert.equal(stats.at(-1)!.name, "Comedy");
});

test("tagShows matches the tagBreakdown bar and splits out unscored shows", () => {
  const entries = [
    entry({ title: "B", genres: ["Drama", "Romance"], score: 9 }),
    entry({ title: "A", genres: ["Drama"], score: 9 }),
    entry({ title: "C", genres: ["Drama"], score: 6 }),
    entry({ title: "Z", genres: ["Drama"], score: 0, status: "plan_to_watch" }),
    entry({ title: "Y", genres: ["Drama"], score: 0, status: "watching" }),
    entry({ title: "Other", genres: ["Action"], score: 4 }),
  ];
  const shows = tagShows(entries, "genres", "Drama");
  const bar = tagBreakdown(entries, "genres").find((s) => s.name === "Drama")!;
  assert.equal(shows.count, bar.count);
  assert.equal(shows.avgScore, bar.avgScore);
  assert.equal(shows.userAvg, (9 + 9 + 6 + 4) / 4);
  // Highest score first, title breaks ties.
  assert.deepEqual(shows.scored.map((e) => e.title), ["A", "B", "C"]);
  assert.deepEqual(shows.unscored.map((e) => e.title), ["Y", "Z"]);
});

test("tagShows handles studios with punctuation and unknown tags", () => {
  const entries = [
    entry({ studios: ["A-1 Pictures"], score: 7 }),
    entry({ studios: ["A-1 Pictures", "CloverWorks"], score: 9 }),
    entry({ studios: ["Bones"], score: 8 }),
  ];
  const a1 = tagShows(entries, "studios", "A-1 Pictures");
  assert.equal(a1.count, 2);
  assert.equal(a1.avgScore, 8);
  const none = tagShows(entries, "studios", "Nope");
  assert.equal(none.count, 0);
  assert.equal(none.avgScore, 0);
  assert.deepEqual(none.unscored, []);
});

test("trimBars keeps top and bottom rows plus the selected one, in order", () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ name: `S${i}` }));
  const short = rows.slice(0, 15);
  assert.equal(trimBars(short, 10, 5), short); // unchanged when it already fits
  const trimmed = trimBars(rows, 10, 5).map((r) => r.name);
  assert.deepEqual(trimmed, [...rows.slice(0, 10), ...rows.slice(15)].map((r) => r.name));
  const withSelected = trimBars(rows, 10, 5, "S12").map((r) => r.name);
  assert.equal(withSelected.length, 16);
  assert.equal(withSelected[10], "S12");
});

test("barDomain includes zero and fits the data with padding", () => {
  const [lo, hi] = barDomain([-0.6, 0.2, 1.4]);
  assert.ok(Math.abs(lo - -0.7) < 1e-9);
  assert.ok(Math.abs(hi - 1.5) < 1e-9);
  assert.deepEqual(barDomain([0.5, 1]).map((v) => +v.toFixed(3)), [0, 1.05]);
  assert.deepEqual(barDomain([-2, -1]).map((v) => +v.toFixed(3)), [-2.1, 0]);
  assert.deepEqual(barDomain([]), [0, 0]);
});

test("barTicks gives round steps that include zero", () => {
  assert.deepEqual(barTicks([-2.55, 0.9]), [-2.5, -2, -1.5, -1, -0.5, 0, 0.5]);
  assert.deepEqual(barTicks([0, 1.05]), [0, 0.25, 0.5, 0.75, 1]);
  assert.ok(barTicks([-1.7, 0.3]).includes(0));
  assert.deepEqual(barTicks([0, 0]), [0]);
});

test("watchTime uses episodes watched and buckets completed shows by finish month", () => {
  const r = watchTime([
    entry({ episodesWatched: 12, finishDate: "2025-03-14" }),
    entry({ episodesWatched: 12, finishDate: "2025-03" }),
    entry({ status: "dropped", episodesWatched: 3, finishDate: null }),
    entry({ episodesWatched: 12, finishDate: "2024" }), // year only -> undated
    entry({ episodesWatched: 5, avgDurationSec: null }),
  ]);
  assert.equal(r.totalSeconds, (12 + 12 + 3 + 12) * 1440);
  assert.equal(r.byStatus.dropped, 3 * 1440);
  assert.deepEqual(r.timeline, [{ month: "2025-03", shows: 2, seconds: 24 * 1440 }]);
  assert.equal(r.undated, 1);
  assert.equal(r.missingDuration, 1);
});

test("dropRates excludes undecided shows and hides tiny samples", () => {
  const entries = [
    ...Array.from({ length: 6 }, () => entry({ numEpisodes: 24 })),
    ...Array.from({ length: 4 }, () => entry({ numEpisodes: 24, status: "dropped" })),
    entry({ numEpisodes: 24, status: "watching" }),
    entry({ numEpisodes: 24, status: "plan_to_watch" }),
    entry({ mediaType: "movie", numEpisodes: 1, status: "dropped" }),
  ];
  const byLength = dropRates(entries, "length", 5);
  const mid = byLength.find((r) => r.name === "14–26 eps")!;
  assert.equal(mid.decided, 10);
  assert.equal(mid.rate, 0.4);
  const movies = byLength.find((r) => r.name === "Movies")!;
  assert.equal(movies.rate, null); // only 1 decided movie
});

test("pearson handles perfect, inverse and zero-variance cases", () => {
  assert.equal(pearson([1, 2, 3], [2, 4, 6]), 1);
  assert.equal(pearson([1, 2, 3], [3, 2, 1]), -1);
  assert.equal(pearson([5, 5, 5], [1, 2, 3]), null);
});

test("compare finds shared shows and the biggest disagreements", () => {
  const ids = Array.from({ length: 10 }, (_, i) => 1000 + i);
  const a = ids.map((id, i) => entry({ animeId: id, score: 5 + (i % 5) }));
  const b = ids.map((id, i) => entry({ animeId: id, score: 5 + (i % 5) }));
  b[0] = { ...b[0], score: 10 }; // a=5, b=10 -> b loved it
  a[1] = { ...a[1], score: 10 }; // a=10, b=6 -> a loved it
  a.push(entry({ animeId: 2000 })); // only on a's list
  b.push(entry({ animeId: 2001, status: "plan_to_watch" })); // not started

  const r = compare(a, b);
  assert.equal(r.sharedCount, 10);
  assert.equal(r.scoredBoth.length, 10);
  assert.ok(r.correlation !== null && r.correlation > 0);
  assert.equal(r.aLovedBHated[0].a.animeId, 1001);
  assert.equal(r.bLovedAHated[0].a.animeId, 1000);
});

test("compare returns null correlation with too few shared scores", () => {
  const r = compare([entry({ animeId: 1 })], [entry({ animeId: 1 })]);
  assert.equal(r.correlation, null);
  assert.equal(r.meanAbsDiff, 0);
});
