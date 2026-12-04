import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getEntries, getUser } from "@/lib/data";
import { LoadingPanel } from "@/components/ui";
import { RefreshButton } from "@/components/RefreshButton";
import { ListManager } from "@/components/ListManager";
import type { ListSort, ListStatusFilter } from "@/components/ListManagerStatusTabs";

const STATUSES: ListStatusFilter[] = ["all", "watching", "completed", "on_hold", "dropped", "plan_to_watch"];
const SORTS: ListSort[] = ["title", "score", "updated"];

export default function ListPage({ searchParams }: PageProps<"/list">) {
  return (
    <Suspense fallback={<LoadingPanel label="Loading your list…" />}>
      <MyList searchParams={searchParams} />
    </Suspense>
  );
}

async function MyList({ searchParams }: { searchParams: Promise<{ status?: string | string[]; sort?: string | string[] }> }) {
  // Checked on the server: hiding the nav link isn't enough.
  const session = await getCurrentSession();
  if (!session) redirect("/api/auth/login?next=/list");

  const query = await searchParams;
  const status = STATUSES.find((s) => s === query.status) ?? "all";
  const sort = SORTS.find((s) => s === query.sort) ?? "title";

  const [user, entries] = await Promise.all([getUser(session.username), getEntries(session.username)]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My List</h1>
          <p className="text-sm text-muted">
            Signed in as{" "}
            <Link href={`/u/${session.username}`} className="text-foreground hover:underline">{session.displayName}</Link>
            {" "}· {entries.length} entries · last synced {user?.lastSyncedAt?.toLocaleString() ?? "never"}
          </p>
        </div>
        <RefreshButton username={session.username} />
      </div>
      <ListManager username={session.username} entries={entries} status={status} sort={sort} />
    </div>
  );
}
