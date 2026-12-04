import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { dropRates } from "@/lib/stats";
import { LoadingPanel, Section } from "@/components/ui";
import { DropRateTable } from "@/components/DropRateTable";
import { ProfileTabs } from "@/components/ProfileTabs";

const MIN_DROP_SAMPLE = 5;

export default function DropsPage({ params }: PageProps<"/u/[username]/drops">) {
  return <Suspense fallback={<LoadingPanel label="Loading drop rates…" />}><Drops params={params} /></Suspense>;
}

async function Drops({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();
  const entries = await getEntries(user.username);
  const byLength = dropRates(entries, "length", MIN_DROP_SAMPLE);
  const byGenre = dropRates(entries, "genre", MIN_DROP_SAMPLE).filter((r) => r.rate != null);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{user.displayName}</h1>
      <ProfileTabs username={user.username} active="drops" />
      <Section title="What you drop" hint="Dropped ÷ (completed + dropped). Watching, on-hold, and plan-to-watch entries are excluded.">
        <div className="grid gap-10 lg:grid-cols-2">
          <div><h2 className="mb-2 font-medium">By length</h2><DropRateTable rows={byLength} minSample={MIN_DROP_SAMPLE} /></div>
          <div><h2 className="mb-2 font-medium">Most-dropped genres</h2>{byGenre.length ? <DropRateTable rows={byGenre} minSample={MIN_DROP_SAMPLE} /> : <p className="text-sm text-muted">Not enough finished or dropped shows yet.</p>}</div>
        </div>
      </Section>
    </div>
  );
}
