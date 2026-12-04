import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { LoadingPanel, Section } from "@/components/ui";
import { ProfileTabs } from "@/components/ProfileTabs";
import { TagBreakdown } from "@/components/TagBreakdown";

export default function StudiosPage({ params, searchParams }: PageProps<"/u/[username]/studios">) {
  return <Suspense fallback={<LoadingPanel label="Loading studios…" />}><Studios params={params} searchParams={searchParams} /></Suspense>;
}

async function Studios({ params, searchParams }: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ studio?: string | string[] }>;
}) {
  const [{ username }, { studio }] = await Promise.all([params, searchParams]);
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();
  const entries = await getEntries(user.username);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{user.displayName}</h1>
      <ProfileTabs username={user.username} active="studios" />
      <Section title="Studios you rate highest and lowest" hint="Same weighting as genres: relative to your average and adjusted for small samples. Studios with fewer than 2 scored shows are hidden.">
        <TagBreakdown
          entries={entries}
          tagKey="studios"
          param="studio"
          selected={studio}
          basePath={`/u/${user.username}/studios`}
          trim={{ top: 10, bottom: 5 }}
        />
      </Section>
    </div>
  );
}
