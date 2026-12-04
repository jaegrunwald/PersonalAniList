import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { watchTime } from "@/lib/stats";
import { LoadingPanel, Section } from "@/components/ui";
import { TimelineChart } from "@/components/Charts";
import { ProfileTabs } from "@/components/ProfileTabs";

export default function TimelinePage({ params }: PageProps<"/u/[username]/timeline">) {
  return <Suspense fallback={<LoadingPanel label="Loading timeline…" />}><Timeline params={params} /></Suspense>;
}

async function Timeline({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();
  const entries = await getEntries(user.username);
  const time = watchTime(entries);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{user.displayName}</h1>
      <ProfileTabs username={user.username} active="timeline" />
      <Section title="Watch timeline" hint={`${time.undated} completed shows have no finish date on MAL and aren't shown.`}>
        {time.timeline.length ? <TimelineChart data={time.timeline.map((t) => ({ month: t.month, shows: t.shows, hours: t.seconds / 3600 }))} /> : <p className="text-muted">No finish dates recorded on MAL.</p>}
      </Section>
    </div>
  );
}
