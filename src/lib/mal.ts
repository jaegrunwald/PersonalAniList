import "server-only";
import type { ListStatus } from "./types";

const API = "https://api.myanimelist.net/v2";
const FIELDS =
  "list_status,mean,genres,studios,num_episodes,average_episode_duration,media_type";

export interface MalListItem {
  node: {
    id: number;
    title: string;
    main_picture?: { medium?: string; large?: string };
    mean?: number;
    genres?: { id: number; name: string }[];
    studios?: { id: number; name: string }[];
    num_episodes?: number;
    average_episode_duration?: number;
    media_type?: string;
  };
  list_status: {
    status: ListStatus;
    score: number;
    num_episodes_watched: number;
    start_date?: string;
    finish_date?: string;
  };
}

export class MalError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface MalAnimeResult {
  node: {
    id: number;
    title: string;
    main_picture?: { medium?: string; large?: string };
    mean?: number;
    genres?: { id: number; name: string }[];
    studios?: { id: number; name: string }[];
    num_episodes?: number;
    average_episode_duration?: number;
    media_type?: string;
  };
}

export interface MalListStatusResponse {
  status: ListStatus;
  score: number;
  num_episodes_watched: number;
  start_date?: string;
  finish_date?: string;
}

/** Fetches a user's entire public anime list, following pagination. Only needs a Client ID. */
export async function fetchAnimeList(username: string): Promise<MalListItem[]> {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) throw new MalError("MAL_CLIENT_ID is not set. Add it to .env.local.", 500);

  let url: string | null =
    `${API}/users/${encodeURIComponent(username)}/animelist` +
    `?fields=${FIELDS}&limit=1000&nsfw=true`;
  const items: MalListItem[] = [];

  while (url) {
    const res = await fetch(url, {
      headers: { "X-MAL-CLIENT-ID": clientId },
      cache: "no-store",
    });

    if (res.status === 404) throw new MalError(`MAL user "${username}" not found.`, 404);
    if (res.status === 403)
      throw new MalError(
        `MAL refused access to "${username}"'s list. It may be private, or you're being rate limited.`,
        403,
      );
    if (!res.ok) throw new MalError(`MAL API error ${res.status}`, res.status);

    const body = (await res.json()) as { data: MalListItem[]; paging?: { next?: string } };
    items.push(...body.data);
    url = body.paging?.next ?? null;
    if (url) await sleep(500); // be polite between pages
  }

  return items;
}

export async function malAuthenticatedRequest(username: string, path: string, init: RequestInit): Promise<Response> {
  const { getValidAccessToken, refreshAccessToken } = await import("./auth");
  const request = async (accessToken: string) => fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body instanceof URLSearchParams ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });

  let accessToken = await getValidAccessToken(username);
  let res = await request(accessToken);
  if (res.status === 401) {
    try {
      accessToken = (await refreshAccessToken(username)).accessToken;
      res = await request(accessToken);
    } catch (error) {
      if (error instanceof Error && error.message === "MAL_SIGN_IN_REQUIRED") throw new MalError("Please sign in again.", 401);
      throw error;
    }
  }
  return res;
}

export async function searchAnime(query: string, limit = 20): Promise<MalAnimeResult[]> {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) throw new MalError("MAL_CLIENT_ID is not set.", 500);
  const fields = "mean,genres,studios,num_episodes,average_episode_duration,media_type";
  const res = await fetch(`${API}/anime?q=${encodeURIComponent(query)}&limit=${limit}&nsfw=true&fields=${fields}`, {
    headers: { "X-MAL-CLIENT-ID": clientId }, cache: "no-store",
  });
  if (!res.ok) throw new MalError(`MAL API error ${res.status}`, res.status);
  const body = await res.json() as { data: MalAnimeResult[] };
  return body.data;
}

export async function fetchAnimeRanking(rankingType: "all" | "bypopularity", limit = 100, offset = 0): Promise<MalAnimeResult[]> {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) throw new MalError("MAL_CLIENT_ID is not set.", 500);
  const fields = "mean,genres,studios,num_episodes,average_episode_duration,media_type";
  const res = await fetch(`${API}/anime/ranking?ranking_type=${rankingType}&limit=${limit}&offset=${offset}&fields=${fields}&nsfw=true`, {
    headers: { "X-MAL-CLIENT-ID": clientId }, cache: "no-store",
  });
  if (!res.ok) throw new MalError(`MAL ranking API error ${res.status}`, res.status);
  const body = await res.json() as { data: MalAnimeResult[] };
  return body.data;
}

export async function fetchAnimeRecommendations(animeId: number): Promise<MalAnimeResult[]> {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) throw new MalError("MAL_CLIENT_ID is not set.", 500);
  const res = await fetch(`${API}/anime/${animeId}?fields=recommendations`, {
    headers: { "X-MAL-CLIENT-ID": clientId }, cache: "no-store",
  });
  if (!res.ok) throw new MalError(`MAL recommendations API error ${res.status}`, res.status);
  const body = await res.json() as { recommendations?: MalAnimeResult[] };
  return body.recommendations ?? [];
}

export async function getAnimeDetails(animeId: number): Promise<MalAnimeResult["node"]> {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) throw new MalError("MAL_CLIENT_ID is not set.", 500);
  const fields = "mean,genres,studios,num_episodes,average_episode_duration,media_type";
  const res = await fetch(`${API}/anime/${animeId}?fields=${fields}`, {
    headers: { "X-MAL-CLIENT-ID": clientId }, cache: "no-store",
  });
  if (!res.ok) throw new MalError(`MAL API error ${res.status}`, res.status);
  return await res.json() as MalAnimeResult["node"];
}

export async function updateAnimeListStatus(username: string, animeId: number, status: ListStatus, score: number, episodes: number): Promise<MalListStatusResponse> {
  const body = new URLSearchParams({ status, score: String(score), num_watched_episodes: String(episodes) });
  const res = await malAuthenticatedRequest(username, `/anime/${animeId}/my_list_status`, { method: "PATCH", body });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new MalError(text || `MAL rejected the list update (${res.status}).`, res.status);
  }
  return await res.json() as MalListStatusResponse;
}

export async function removeAnimeFromList(username: string, animeId: number): Promise<void> {
  const res = await malAuthenticatedRequest(username, `/anime/${animeId}/my_list_status`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new MalError(`MAL rejected the removal (${res.status}).`, res.status);
}
