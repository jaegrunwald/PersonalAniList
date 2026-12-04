import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentSession, deleteSessionAndTokens } from "@/lib/auth";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (session) await deleteSessionAndTokens(session.username);
  const cookieStore = await cookies();
  cookieStore.delete("pal_session");
  return NextResponse.redirect(new URL("/", request.url), 303);
}

export function GET() {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}
