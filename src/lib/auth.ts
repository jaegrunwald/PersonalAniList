import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { OAuthState, CurrentSession } from "./auth-core";
import { shouldRefreshToken } from "./auth-core";

export { generateOAuthState, validateOAuthState, shouldRefreshToken, validateEditInput, assertCanEditList, safeReturnTo } from "./auth-core";
export type { OAuthState, CurrentSession } from "./auth-core";

const SESSION_COOKIE = "pal_session";
const OAUTH_COOKIE = "pal_oauth";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

function secretKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set.");
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptSecret(value: string): string {
  const [ivText, tagText, ciphertextText, ...extra] = value.split(".");
  if (!ivText || !tagText || !ciphertextText || extra.length) throw new Error("Invalid encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}

export async function getCurrentSession(): Promise<CurrentSession | null> {
  // Opt into request time before the expiry check's Date.now(), so prerendering never reaches it.
  await connection();
  const cookieStore = await cookies();
  const id = cookieStore.get(SESSION_COOKIE)?.value;
  if (!id) return null;
  const db = getDb();
  const row = db.select().from(schema.sessions).where(eq(schema.sessions.id, id)).get();
  if (!row || row.expiresAt.getTime() <= Date.now()) {
    if (row) db.delete(schema.sessions).where(eq(schema.sessions.id, id)).run();
    return null;
  }
  const user = db.select().from(schema.users).where(eq(schema.users.username, row.username)).get();
  return user ? { id, username: user.username, displayName: user.displayName } : null;
}

export async function createSession(username: string): Promise<string> {
  const db = getDb();
  const now = new Date();
  const id = randomUUID();
  db.insert(schema.sessions).values({ id, username, createdAt: now, expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000) }).run();
  return id;
}

export async function deleteSessionAndTokens(username: string): Promise<void> {
  const db = getDb();
  db.delete(schema.sessions).where(eq(schema.sessions.username, username)).run();
  db.delete(schema.oauthTokens).where(eq(schema.oauthTokens.username, username)).run();
}

export async function logoutAction(): Promise<void> {
  "use server";
  const session = await getCurrentSession();
  if (session) await deleteSessionAndTokens(session.username);
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function setSessionCookie(id: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function setOAuthCookie(value: OAuthState): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(OAUTH_COOKIE, JSON.stringify(value), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
}

export async function consumeOAuthCookie(): Promise<OAuthState | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(OAUTH_COOKIE)?.value;
  cookieStore.delete(OAUTH_COOKIE);
  if (!raw) return null;
  try { return JSON.parse(raw) as OAuthState; } catch { return null; }
}

export async function clearOAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(OAUTH_COOKIE);
}

interface StoredTokenState { accessToken: string; refreshToken: string; expiresAt: Date }
const refreshFlights = new Map<string, Promise<StoredTokenState>>();

async function readStoredTokens(username: string): Promise<StoredTokenState | null> {
  const row = getDb().select().from(schema.oauthTokens).where(eq(schema.oauthTokens.username, username)).get();
  if (!row) return null;
  return { accessToken: decryptSecret(row.encryptedAccessToken), refreshToken: decryptSecret(row.encryptedRefreshToken), expiresAt: row.accessTokenExpiresAt };
}

async function exchangeRefresh(username: string, refreshToken: string): Promise<StoredTokenState> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: process.env.MAL_CLIENT_ID ?? "",
    client_secret: process.env.MAL_CLIENT_SECRET ?? "",
    refresh_token: refreshToken,
  });
  const res = await fetch("https://myanimelist.net/v1/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store" });
  if (!res.ok) throw new Error("MAL_REFRESH_REJECTED");
  const token = await res.json() as { access_token: string; refresh_token: string; expires_in: number };
  const state = { accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: new Date(Date.now() + token.expires_in * 1000) };
  getDb().insert(schema.oauthTokens).values({
    username,
    encryptedAccessToken: encryptSecret(state.accessToken),
    encryptedRefreshToken: encryptSecret(state.refreshToken),
    accessTokenExpiresAt: state.expiresAt,
    updatedAt: new Date(),
  }).onConflictDoUpdate({ target: schema.oauthTokens.username, set: {
    encryptedAccessToken: encryptSecret(state.accessToken), encryptedRefreshToken: encryptSecret(state.refreshToken), accessTokenExpiresAt: state.expiresAt, updatedAt: new Date(),
  } }).run();
  return state;
}

export async function refreshAccessToken(username: string): Promise<StoredTokenState> {
  const current = await readStoredTokens(username);
  if (!current) throw new Error("MAL_SIGN_IN_REQUIRED");
  const active = refreshFlights.get(username);
  if (active) return active;
  const flight = exchangeRefresh(username, current.refreshToken).catch(async (error) => {
    if (error instanceof Error && error.message === "MAL_REFRESH_REJECTED") await deleteSessionAndTokens(username);
    throw error;
  }).finally(() => refreshFlights.delete(username));
  refreshFlights.set(username, flight);
  return flight;
}

export async function getValidAccessToken(username: string): Promise<string> {
  const current = await readStoredTokens(username);
  if (!current) throw new Error("MAL_SIGN_IN_REQUIRED");
  if (shouldRefreshToken(current.expiresAt)) {
    return (await refreshAccessToken(username)).accessToken;
  }
  return current.accessToken;
}

export async function storeOAuthTokens(username: string, accessToken: string, refreshToken: string, expiresIn: number): Promise<void> {
  const now = new Date();
  getDb().insert(schema.oauthTokens).values({
    username,
    encryptedAccessToken: encryptSecret(accessToken),
    encryptedRefreshToken: encryptSecret(refreshToken),
    accessTokenExpiresAt: new Date(now.getTime() + expiresIn * 1000),
    updatedAt: now,
  }).onConflictDoUpdate({ target: schema.oauthTokens.username, set: {
    encryptedAccessToken: encryptSecret(accessToken), encryptedRefreshToken: encryptSecret(refreshToken), accessTokenExpiresAt: new Date(now.getTime() + expiresIn * 1000), updatedAt: now,
  } }).run();
}
