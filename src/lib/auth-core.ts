import { randomBytes, timingSafeEqual } from "node:crypto";

export interface OAuthState { state: string; verifier: string; returnTo?: string }

export function generateOAuthState(): OAuthState {
  return { state: randomBytes(32).toString("base64url"), verifier: randomBytes(32).toString("base64url") };
}

/** Only same-origin relative paths ("/list", not "//evil.com" or "https://…") are allowed after sign-in. */
export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  for (const char of value) if (char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f) return null;
  return value;
}

export function validateOAuthState(expected: string, received: string | null): boolean {
  if (!received || expected.length !== received.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
}

export function shouldRefreshToken(expiresAt: Date, now = new Date(), marginMs = 5 * 60 * 1000): boolean {
  return expiresAt.getTime() - now.getTime() <= marginMs;
}

export function validateEditInput(score: number, episodes: number, totalEpisodes: number | null): string | null {
  if (!Number.isInteger(score) || score < 0 || score > 10) return "Score must be a whole number from 0 to 10.";
  if (!Number.isInteger(episodes) || episodes < 0) return "Episodes watched must be zero or a positive whole number.";
  if (totalEpisodes != null && totalEpisodes > 0 && episodes > totalEpisodes) return `Episodes watched cannot exceed ${totalEpisodes}.`;
  return null;
}

export interface CurrentSession { id: string; username: string; displayName: string }

export function assertCanEditList(session: CurrentSession | null, targetUsername: string): string | null {
  if (!session) return "Sign in with MyAnimeList to edit this list.";
  if (session.username !== targetUsername.trim().toLowerCase()) return "You can only edit your own MyAnimeList list.";
  return null;
}
