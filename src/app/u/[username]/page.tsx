import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntries, getUser, getUsers } from "@/lib/data";
import { dropRates, formatDuration, scoreVsMean, tagBreakdown, trimBars, watchTime } from "@/lib/stats";
import { LoadingPanel, Section, Stat, signed } from "@/components/ui";
import { TagChart, TimelineChart } from "@/components/Charts";
import { DropRateTable } from "@/components/DropRateTable";
import { RefreshButton } from "@/components/RefreshButton";
import { ProfileTabs } from "@/components/ProfileTabs";
import { getCurrentSession } from "@/lib/auth";

const MIN_DROP_SAMPLE = 5;

export default function UserPage({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<LoadingPanel label="Loading stats…" />}>
      <UserStats params={params} />
    </Suspense>
  );
}

async function UserStats({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();

  const [entries, everyone, session] = await Promise.all([getEntries(user.username), getUsers(), getCurrentSession()]);
  const friends = everyone.filter((u) => u.username !== user.username);

  const scored = entries.filter((e) => e.score > 0);
  const completed = entries.filter((e) => e.status === "completed");
  const vsMean = scoreVsMean(entries);
  const genres = tagBreakdown(entries, "genres").filter((g) => g.count >= 2);
  const studios = tagBreakdown(entries, "studios").filter((s) => s.count >= 2);
  const time = watchTime(entries);
  const byLength = dropRates(entries, "length", MIN_DROP_SAMPLE);
  const byGenre = dropRates(entries, "genre", MIN_DROP_SAMPLE).filter((r) => r.rate != null);

  // Keep the genre chart readable: top 8 and bottom 5.
  const genreChart = trimBars(genres, 8, 5);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{user.displayName}</h1>
          <p className="text-sm text-muted">
            {entries.length} entries · last synced {user.lastSyncedAt?.toLocaleString() ?? "never"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RefreshButton username={user.username} />
          {session?.username === user.username && (
            <Link href="/list" className="text-sm text-muted hover:text-foreground">Edit list →</Link>
          )}
        </div>
      </div>

      <ProfileTabs username={user.username} active="" />

      {friends.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Compare with:</span>
          {friends.map((f) => (
            <Link
              key={f.username}
              href={`/compare/${user.username}/${f.username}`}
              className="rounded-full border border-line px-3 py-1 hover:bg-line/40"
            >
              {f.displayName}
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Time watched" value={formatDuration(time.totalSeconds)} />
        <Stat label="Completed" value={completed.length} />
        <Stat
          label="Your average score"
          value={scored.length ? (scored.reduce((s, e) => s + e.score, 0) / scored.length).toFixed(2) : "—"}
        />
        <Stat
          label="Vs. MAL average"
          value={vsMean.count ? `${signed(vsMean.avgDiff, 2)} pts` : "—"}
        />
      </div>

      <Section
        id="genres"
        title="Genres you rate highest and lowest"
        hint="Relative to your own average and adjusted for sample size, so one great show doesn't carry a genre. Genres with fewer than 2 scored shows are hidden."
      >
        {genreChart.length ? <TagChart data={genreChart} /> : <p className="text-muted">Not enough scored shows yet.</p>}
      </Section>

      <Section
        id="studios"
        title="Favorite studios"
        hint="Same weighting as genres. Studios with fewer than 2 scored shows are hidden."
      >
        <ol className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {studios.slice(0, 10).map((s, i) => (
            <li key={s.name} className="flex justify-between border-b border-line py-1.5 text-sm">
              <span>
                <span className="mr-2 text-muted tabular-nums">{i + 1}.</span>
                {s.name}
              </span>
              <span className="tabular-nums text-muted">
                {s.avgScore.toFixed(1)} avg · {s.count} shows
              </span>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="timeline"
        title="Watch timeline"
        hint={[
          "Hours of completed anime, by the month you finished it.",
          time.undated ? `${time.undated} completed shows have no finish date on MAL and aren't shown.` : "",
        ].join(" ")}
      >
        {time.timeline.length ? (
          <TimelineChart data={time.timeline.map((t) => ({ month: t.month, shows: t.shows, hours: t.seconds / 3600 }))} />
        ) : (
          <p className="text-muted">No finish dates recorded on MAL.</p>
        )}
      </Section>

      <Section
        id="drops"
        title="What you drop"
        hint="Dropped ÷ (completed + dropped). Shows you're still watching, on hold or planning are left out."
      >
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="mb-2 font-medium">By length</h3>
            <DropRateTable rows={byLength} minSample={MIN_DROP_SAMPLE} />
          </div>
          <div>
            <h3 className="mb-2 font-medium">Most-dropped genres</h3>
            {byGenre.length ? (
              <DropRateTable rows={byGenre.slice(0, 8)} minSample={MIN_DROP_SAMPLE} />
            ) : (
              <p className="text-sm text-muted">Not enough finished or dropped shows yet.</p>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}
