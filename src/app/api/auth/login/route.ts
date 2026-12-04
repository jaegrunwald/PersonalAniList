import { NextResponse } from "next/server";
import { generateOAuthState, safeReturnTo, setOAuthCookie } from "@/lib/auth";

function redirectUri(requestUrl: string): string {
  return process.env.MAL_REDIRECT_URI ?? new URL("/api/auth/callback", requestUrl).toString();
}

export async function GET(request: Request) {
  const oauth = generateOAuthState();
  // ?next=/list sends the user back there after MAL sign-in (relative paths only).
  const returnTo = safeReturnTo(new URL(request.url).searchParams.get("next"));
  await setOAuthCookie(returnTo ? { ...oauth, returnTo } : oauth);
  const url = new URL("https://myanimelist.net/v1/oauth2/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", process.env.MAL_CLIENT_ID ?? "");
  url.searchParams.set("code_challenge", oauth.verifier);
  url.searchParams.set("code_challenge_method", "plain");
  url.searchParams.set("state", oauth.state);
  url.searchParams.set("redirect_uri", redirectUri(request.url));
  return NextResponse.redirect(url);
}
