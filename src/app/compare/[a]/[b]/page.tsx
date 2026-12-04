import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { compare } from "@/lib/stats";
import { Section, LoadingPanel, ShowRow, Stat } from "@/components/ui";

export default function ComparePage({ params }: PageProps<"/compare/[a]/[b]">) {
  return (
    <Suspense fallback={<LoadingPanel label="Comparing…" />}>
      <Comparison params={params} />
    </Suspense>
  );
}

function describeMatch(r: number): string {
  if (r >= 0.7) return "Very similar taste";
  if (r >= 0.4) return "Pretty similar taste";
  if (r >= 0.1) return "Somewhat similar taste";
  if (r > -0.1) return "No real pattern";
  if (r > -0.4) return "Somewhat opposite taste";
  return "Opposite taste";
}

async function Comparison({ params }: { params: Promise<{ a: string; b: string }> }) {
  const { a, b } = await params;
  const [userA, userB] = await Promise.all([getUser(decodeURIComponent(a)), getUser(decodeURIComponent(b))]);
  if (!userA || !userB) notFound();

  const [entriesA, entriesB] = await Promise.all([getEntries(userA.username), getEntries(userB.username)]);
  const r = compare(entriesA, entriesB);
  const nameA = userA.displayName;
  const nameB = userB.displayName;

  // Most-agreed-on favorites: both scored high, sorted by combined score.
  const sharedFavorites = [...r.scoredBoth]
    .filter((s) => s.a.score >= 8 && s.b.score >= 8)
    .sort((x, y) => y.a.score + y.b.score - (x.a.score + x.b.score))
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">
          <Link href={`/u/${userA.username}`} className="hover:underline">{nameA}</Link>
          <span className="text-muted"> vs </span>
          <Link href={`/u/${userB.username}`} className="hover:underline">{nameB}</Link>
        </h1>
        <Link href={`/compare/${userB.username}/${userA.username}`} className="text-sm text-muted hover:underline">
          Swap sides
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Shows you've both watched" value={r.sharedCount} />
        <Stat
          label="Taste match"
          value={
            r.correlation == null ? (
              <span className="text-base font-normal text-muted">Need 8+ shows you&apos;ve both scored</span>
            ) : (
              <>
                {Math.round(r.correlation * 100)}%
                <div className="text-sm font-normal text-muted">{describeMatch(r.correlation)}</div>
              </>
            )
          }
        />
        <Stat
          label="Usually apart by"
          value={r.meanAbsDiff == null ? "—" : `${r.meanAbsDiff.toFixed(1)} pts`}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title={`${nameA} loved, ${nameB} didn't`}>
          {r.aLovedBHated.length ? (
            <ul>
              {r.aLovedBHated.map((s) => (
                <ShowRow key={s.a.animeId} entry={s.a} detail={`${s.a.score} vs ${s.b.score}`} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No disagreements in this direction.</p>
          )}
        </Section>
        <Section title={`${nameB} loved, ${nameA} didn't`}>
          {r.bLovedAHated.length ? (
            <ul>
              {r.bLovedAHated.map((s) => (
                <ShowRow key={s.a.animeId} entry={s.a} detail={`${s.b.score} vs ${s.a.score}`} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No disagreements in this direction.</p>
          )}
        </Section>
      </div>

      <Section title="Shared favorites" hint="Shows you both scored 8 or higher.">
        {sharedFavorites.length ? (
          <ul>
            {sharedFavorites.map((s) => (
              <ShowRow key={s.a.animeId} entry={s.a} detail={`${s.a.score} & ${s.b.score}`} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No shared 8+ shows yet.</p>
        )}
      </Section>
    </div>
  );
}
