import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { scoreVsMean } from "@/lib/stats";
import { LoadingPanel, Section, ShowRow } from "@/components/ui";
import { ProfileTabs } from "@/components/ProfileTabs";

export default function TakesPage({ params }: PageProps<"/u/[username]/takes">) {
  return <Suspense fallback={<LoadingPanel label="Loading takes…" />}><Takes params={params} /></Suspense>;
}

async function Takes({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();
  const entries = await getEntries(user.username);
  const vsMean = scoreVsMean(entries, 10);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{user.displayName}</h1>
      <ProfileTabs username={user.username} active="takes" />
      <Section title="Your takes vs. the community" hint={`Across ${vsMean.count} scored shows.`}>
        <div className="grid gap-8 lg:grid-cols-2">
          <div><h2 className="mb-2 font-medium">You like more than everyone else</h2><ul>{vsMean.overrated.map((d) => <ShowRow key={d.entry.animeId} entry={d.entry} detail={`${d.entry.score} vs ${d.entry.mean?.toFixed(2)} (${d.diff >= 0 ? "+" : ""}${d.diff.toFixed(1)})`} />)}</ul></div>
          <div><h2 className="mb-2 font-medium">You like less than everyone else</h2><ul>{vsMean.underrated.map((d) => <ShowRow key={d.entry.animeId} entry={d.entry} detail={`${d.entry.score} vs ${d.entry.mean?.toFixed(2)} (${d.diff >= 0 ? "+" : ""}${d.diff.toFixed(1)})`} />)}</ul></div>
        </div>
      </Section>
    </div>
  );
}
