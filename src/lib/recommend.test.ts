import { test } from "node:test";
import assert from "node:assert/strict";
import type { Entry } from "./types";
import { rankCandidates, rankPlanToWatch, scoreCandidate, tasteProfile, type CandidateAnime } from "./recommend";

function entry(over: Partial<Entry> = {}): Entry {
  return {
    animeId: 1, title: "Show", picture: null, mean: 8, genres: ["Action"], studios: ["MAPPA"],
    numEpisodes: 12, avgDurationSec: 1440, mediaType: "tv", status: "completed", score: 9,
    episodesWatched: 12, finishDate: null, ...over,
  };
}

function candidate(over: Partial<CandidateAnime> = {}): CandidateAnime {
  return { id: 100, title: "Candidate", picture: null, mean: 8.5, numEpisodes: 12, mediaType: "tv", genres: ["Action"], studios: ["MAPPA"], ...over };
}

test("tasteProfile combines liking and log-scaled interest", () => {
  const entries = [entry({ score: 10 }), entry({ score: 8 }), entry({ genres: ["Drama"], studios: ["Bones"], score: 6 })];
  const profile = tasteProfile(entries);
  const action = profile.genres.find((tag) => tag.name === "Action")!;
  assert.ok(action.interest > 0);
  assert.ok(action.score !== action.liking);
});

test("scoreCandidate rewards matching genres and studios", () => {
  const profile = tasteProfile([entry(), entry({ animeId: 2, score: 10 })]);
  const match = scoreCandidate(candidate(), profile);
  const mismatch = scoreCandidate(candidate({ genres: ["Romance"], studios: ["Bones"] }), profile);
  assert.ok(match.rankScore > mismatch.rankScore);
  assert.match(match.reason, /Action|MAPPA/);
});

test("rankCandidates excludes shows already on the user's list", () => {
  const profile = tasteProfile([entry()]);
  const ranked = rankCandidates([candidate({ id: 1 }), candidate({ id: 2 })], profile, new Set([1]));
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, 2);
});

test("rankPlanToWatch ranks saved plan-to-watch entries", () => {
  const profile = tasteProfile([entry()]);
  const entries = [
    entry({ animeId: 10, title: "Plan A", status: "plan_to_watch", genres: ["Romance"] }),
    entry({ animeId: 11, title: "Plan B", status: "plan_to_watch", genres: ["Action"] }),
  ];
  const ranked = rankPlanToWatch(entries, profile);
  assert.equal(ranked[0].title, "Plan B");
});
