"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import { MalError } from "@/lib/mal";
import {
  SYNC_COOLDOWN_MS,
  isAllowedUser,
  isValidUsername,
  normalizeUsername,
  syncUser,
} from "@/lib/sync";
import { getUser } from "@/lib/data";
import { assertCanEditList, getCurrentSession, validateEditInput } from "@/lib/auth";
import { removeAnimeFromList, searchAnime, updateAnimeListStatus } from "@/lib/mal";
import { getDb, schema } from "@/db";
import { eq, and } from "drizzle-orm";

export interface ActionState {
  error?: string;
  message?: string;
}

// The editor lives on /list, but edits also change the stats on /u/[me] and /recommendations.
// refresh() only re-renders the current page; revalidatePath also drops the client's cached
// copies of those routes so navigating to them shows the new data.
function refreshAfterListEdit() {
  refresh();
  revalidatePath("/u/[username]", "layout");
  revalidatePath("/recommendations");
}

function errorMessage(err: unknown): string {
  if (err instanceof MalError) return err.message;
  console.error(err);
  return "Something went wrong talking to MyAnimeList. Try again in a minute.";
}

export async function addUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = String(formData.get("username") ?? "").trim();
  if (!isValidUsername(raw)) return { error: "That doesn't look like a MAL username." };
  if (!isAllowedUser(raw)) return { error: "That user isn't on this app's allowlist." };

  const existing = await getUser(raw);
  if (!existing) {
    try {
      await syncUser(raw);
    } catch (err) {
      return { error: errorMessage(err) };
    }
  }
  redirect(`/u/${normalizeUsername(raw)}`); // must be outside try/catch: redirect() throws
}

// Bound to a username in RefreshButton; the form state/data arguments aren't needed.
export async function refreshUserAction(username: string): Promise<ActionState> {
  const user = await getUser(username);
  if (!user) return { error: "Unknown user." };

  const last = user.lastSyncedAt?.getTime() ?? 0;
  const waitMs = last + SYNC_COOLDOWN_MS - Date.now();
  if (waitMs > 0) {
    return { error: `Refreshed recently. Try again in ${Math.ceil(waitMs / 60000)} min.` };
  }

  try {
    const { count } = await syncUser(user.username, user.displayName);
    refreshAfterListEdit(); // RefreshButton is on /list as well as the profile
    return { message: `Updated ${count} entries.` };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

export async function updateListEntryAction(username: string, animeId: number, status: string, score: number, episodesWatched: number): Promise<ActionState> {
  const session = await getCurrentSession();
  const forbidden = assertCanEditList(session, username);
  if (forbidden) return { error: forbidden };

  const db = getDb();
  const anime = db.select().from(schema.anime).where(eq(schema.anime.id, animeId)).get();
  const inputError = validateEditInput(score, episodesWatched, anime?.numEpisodes ?? null);
  if (inputError) return { error: inputError };
  if (!["watching", "completed", "on_hold", "dropped", "plan_to_watch"].includes(status)) return { error: "Invalid list status." };

  try {
    const response = await updateAnimeListStatus(session!.username, animeId, status as "watching" | "completed" | "on_hold" | "dropped" | "plan_to_watch", score, episodesWatched);
    db.update(schema.listEntries).set({
      status: response.status,
      score: response.score,
      episodesWatched: response.num_episodes_watched,
      startDate: response.start_date ?? null,
      finishDate: response.finish_date ?? null,
      updatedAt: new Date(),
    }).where(and(eq(schema.listEntries.username, session!.username), eq(schema.listEntries.animeId, animeId))).run();
    refreshAfterListEdit();
    return { message: "Saved to MyAnimeList." };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

export async function removeListEntryAction(username: string, animeId: number): Promise<ActionState> {
  const session = await getCurrentSession();
  const forbidden = assertCanEditList(session, username);
  if (forbidden) return { error: forbidden };
  try {
    await removeAnimeFromList(session!.username, animeId);
    getDb().delete(schema.listEntries).where(and(eq(schema.listEntries.username, session!.username), eq(schema.listEntries.animeId, animeId))).run();
    refreshAfterListEdit();
    return { message: "Removed from MyAnimeList." };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

export async function searchAnimeAction(username: string, query: string): Promise<ActionState & { results?: unknown[] }> {
  const session = await getCurrentSession();
  const forbidden = assertCanEditList(session, username);
  if (forbidden) return { error: forbidden };
  if (!query.trim()) return { error: "Enter an anime title." };
  try {
    return { message: "Search complete.", results: await searchAnime(query.trim(), 20) };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

export async function addAnimeToListAction(username: string, animeId: number, status: string, score: number, episodesWatched: number): Promise<ActionState> {
  const session = await getCurrentSession();
  const forbidden = assertCanEditList(session, username);
  if (forbidden) return { error: forbidden };
  if (!["watching", "completed", "on_hold", "dropped", "plan_to_watch"].includes(status)) return { error: "Invalid list status." };

  try {
    const { getAnimeDetails } = await import("@/lib/mal");
    const node = await getAnimeDetails(animeId);
    const inputError = validateEditInput(score, episodesWatched, node.num_episodes ?? null);
    if (inputError) return { error: inputError };

    const response = await updateAnimeListStatus(session!.username, animeId, status as "watching" | "completed" | "on_hold" | "dropped" | "plan_to_watch", score, episodesWatched);
    const db = getDb();
    const now = new Date();
    db.insert(schema.anime).values({
      id: node.id, title: node.title, picture: node.main_picture?.medium ?? null,
      mean: node.mean ?? null, numEpisodes: node.num_episodes ?? null,
      avgDurationSec: node.average_episode_duration ?? null, mediaType: node.media_type ?? null,
      genres: node.genres?.map((g) => g.name) ?? [], studios: node.studios?.map((s) => s.name) ?? [], updatedAt: now,
    }).onConflictDoUpdate({ target: schema.anime.id, set: {
      title: node.title, picture: node.main_picture?.medium ?? null, mean: node.mean ?? null,
      numEpisodes: node.num_episodes ?? null, avgDurationSec: node.average_episode_duration ?? null,
      mediaType: node.media_type ?? null, genres: node.genres?.map((g) => g.name) ?? [],
      studios: node.studios?.map((s) => s.name) ?? [], updatedAt: now,
    } }).run();

    db.insert(schema.listEntries).values({
      username: session!.username, animeId, status: response.status, score: response.score,
      episodesWatched: response.num_episodes_watched, startDate: response.start_date ?? null, finishDate: response.finish_date ?? null,
    }).onConflictDoUpdate({ target: [schema.listEntries.username, schema.listEntries.animeId], set: {
      status: response.status, score: response.score, episodesWatched: response.num_episodes_watched,
      startDate: response.start_date ?? null, finishDate: response.finish_date ?? null,
    } }).run();
    refreshAfterListEdit();
    return { message: "Added to MyAnimeList." };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}
