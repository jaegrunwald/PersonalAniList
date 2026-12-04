import { NextResponse } from "next/server";
import { consumeOAuthCookie, createSession, safeReturnTo, setSessionCookie, storeOAuthTokens, validateOAuthState } from "@/lib/auth";
import { isAllowedUser, normalizeUsername } from "@/lib/sync";
import { getDb, schema } from "@/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  if (oauthError) return NextResponse.redirect(new URL("/?auth_error=sign_in_failed", url.origin));

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauth = await consumeOAuthCookie();
  if (!code || !oauth || !validateOAuthState(oauth.state, state)) {
    return NextResponse.redirect(new URL("/?auth_error=invalid_callback", url.origin));
  }

  const redirectUri = process.env.MAL_REDIRECT_URI ?? new URL("/api/auth/callback", url.origin).toString();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: process.env.MAL_CLIENT_ID ?? "",
    client_secret: process.env.MAL_CLIENT_SECRET ?? "",
    code,
    code_verifier: oauth.verifier,
    redirect_uri: redirectUri,
  });
  const tokenRes = await fetch("https://myanimelist.net/v1/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store",
  });
  if (!tokenRes.ok) {
    const malError = await tokenRes.text().catch(() => "");
    console.error("MAL OAuth token exchange failed", tokenRes.status, malError);
    return NextResponse.redirect(new URL("/?auth_error=token_failed", url.origin));
  }
  const tokens = await tokenRes.json() as { access_token: string; refresh_token: string; expires_in: number };

  const meRes = await fetch("https://api.myanimelist.net/v2/users/@me", {
    headers: { Authorization: `Bearer ${tokens.access_token}` }, cache: "no-store",
  });
  if (!meRes.ok) return NextResponse.redirect(new URL("/?auth_error=user_failed", url.origin));
  const me = await meRes.json() as { id: number; name: string };
  const username = normalizeUsername(me.name);
  if (!isAllowedUser(username)) return NextResponse.redirect(new URL("/?auth_error=user_not_allowed", url.origin));

  const db = getDb();
  db.insert(schema.users).values({ username, displayName: me.name, lastSyncedAt: null }).onConflictDoUpdate({
    target: schema.users.username, set: { displayName: me.name },
  }).run();
  await storeOAuthTokens(username, tokens.access_token, tokens.refresh_token, tokens.expires_in);
  const sessionId = await createSession(username);
  await setSessionCookie(sessionId);

  const returnTo = safeReturnTo(oauth.returnTo) ?? `/u/${encodeURIComponent(username)}`;
  return NextResponse.redirect(new URL(returnTo, url.origin));
}
