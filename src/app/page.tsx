import { Suspense } from "react";
import Link from "next/link";
import { LoadingPanel } from "@/components/ui";
import { getUsers } from "@/lib/data";
import { AddUserForm } from "@/components/AddUserForm";

async function UserList() {
  const users = await getUsers();
  if (users.length === 0) return <p className="text-muted">No one added yet. Start with your own username.</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {users.map((u) => (
        <li key={u.username}>
          <Link
            href={`/u/${u.username}`}
            className="block rounded-lg border border-line px-4 py-3 hover:bg-line/40"
          >
            <div className="font-medium">{u.displayName}</div>
            <div className="text-sm text-muted">
              {u.lastSyncedAt ? `Synced ${u.lastSyncedAt.toLocaleString()}` : "Never synced"}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function AuthError({ searchParams }: { searchParams: Promise<{ auth_error?: string }> }) {
  const { auth_error } = await searchParams;
  if (!auth_error) return null;
  const messages: Record<string, string> = {
    sign_in_failed: "MyAnimeList canceled sign-in.",
    invalid_callback: "The sign-in callback was invalid or expired. Please try again.",
    token_failed: "MAL could not complete sign-in. Check the registered redirect URI and client secret, then try again.",
    user_failed: "MAL returned no usable signed-in user.",
    user_not_allowed: "This MAL account is not allowed by this app's allowlist.",
  };
  return <div role="alert" className="rounded-lg border border-[var(--viz-neg)] px-4 py-3 text-sm text-[var(--viz-neg)]">{messages[auth_error] ?? "Sign-in failed. Please try again."}</div>;
}

export default function Home({ searchParams }: { searchParams: Promise<{ auth_error?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold">PAL Stats</h1>
        <p className="mt-2 text-muted">
          Add a MyAnimeList username (the list must be public) to see stats and compare with friends.
        </p>
      </div>
      <AddUserForm />
      <div>
        <h2 className="mb-3 text-lg font-semibold">Users</h2>
        <Suspense fallback={<LoadingPanel />}>
          <UserList />
        </Suspense>
      </div>
      <Suspense fallback={null}><AuthError searchParams={searchParams} /></Suspense>
    </div>
  );
}
