import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getEntries, getUser } from "@/lib/data";
import { LoadingPanel, Section } from "@/components/ui";
import { ProfileTabs } from "@/components/ProfileTabs";
import { TagBreakdown } from "@/components/TagBreakdown";

export default function GenresPage({ params, searchParams }: PageProps<"/u/[username]/genres">) {
  return <Suspense fallback={<LoadingPanel label="Loading genres…" />}><Genres params={params} searchParams={searchParams} /></Suspense>;
}

async function Genres({ params, searchParams }: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ genre?: string | string[] }>;
}) {
  const [{ username }, { genre }] = await Promise.all([params, searchParams]);
  const user = await getUser(decodeURIComponent(username));
  if (!user) notFound();
  const entries = await getEntries(user.username);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{user.displayName}</h1>
      <ProfileTabs username={user.username} active="genres" />
      <Section title="Genres you rate highest and lowest" hint="Scores are relative to your average and adjusted for small samples.">
        <TagBreakdown entries={entries} tagKey="genres" param="genre" selected={genre} basePath={`/u/${user.username}/genres`} />
      </Section>
    </div>
  );
}
