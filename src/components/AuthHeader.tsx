import { Suspense } from "react";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth";
import { NavLinks } from "./NavLinks";

async function AuthHeaderContent() {
  const session = await getCurrentSession();
  if (!session) {
    return <a href="/api/auth/login" className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-line/40">Sign in with MAL</a>;
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <NavLinks />
      <Link href={`/u/${session.username}`} className="text-muted hover:text-foreground">Signed in as {session.displayName}</Link>
      <form action="/api/auth/logout" method="post">
        <button type="submit" className="rounded-md border border-line px-3 py-1.5 hover:bg-line/40">Sign out</button>
      </form>
    </div>
  );
}

export function AuthHeader() {
  return (
    <Suspense fallback={<span className="h-8 w-36" />}>
      <AuthHeaderContent />
    </Suspense>
  );
}
