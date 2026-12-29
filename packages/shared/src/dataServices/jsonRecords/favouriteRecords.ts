import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "../../logging";
import { FAVORITES_KEY } from "../../storageKeys";
import { TableNames } from "../tableNames";
import type { JsonRecordTables } from "./types";

type FavoriteLink = {
  id?: string;
  label: string;
  path: string;
  folder?: string;
};

/** The favourites record: links plus the user's folder names. */
export type FavoriteStorageValue = {
  favorites: FavoriteLink[];
  folders: string[];
};

/** The trimmed folder name, or '' when there is none. */
function normalizeFolderName(value?: string) {
  return typeof value === "string" ? value.trim() : "";
}

/** Whether a stored item is a usable link. */
function isFavoriteLink(item: unknown): item is FavoriteLink {
  return Boolean(
    item &&
    typeof item === "object" &&
    typeof (item as FavoriteLink).path === "string" &&
    typeof (item as FavoriteLink).label === "string",
  );
}

/** Keeps the usable links and trims their folder names. */
function normalizeFavoriteLinks(items: unknown[]): FavoriteLink[] {
  return items.filter(isFavoriteLink).map((item) => ({
    ...item,
    folder: normalizeFolderName(item.folder) || undefined,
  }));
}

/**
 * Accepts either the current `{ favorites, folders }` shape or the older plain
 * array of links, drops invalid entries, and trims and sorts folder names.
 */
export function normalizeFavoriteStorageValue(
  value: unknown,
): FavoriteStorageValue {
  if (Array.isArray(value)) {
    return { favorites: normalizeFavoriteLinks(value), folders: [] };
  }

  if (value && typeof value === "object") {
    const candidate = value as Partial<FavoriteStorageValue>;
    const folders = Array.isArray(candidate.folders)
      ? candidate.folders.filter(
          (folder): folder is string =>
            typeof folder === "string" && folder.trim().length > 0,
        )
      : [];
    const favorites = Array.isArray(candidate.favorites)
      ? normalizeFavoriteLinks(candidate.favorites)
      : [];

    return {
      favorites,
      folders: Array.from(new Set(folders.map((folder) => folder.trim()))).sort(
        (left, right) => left.localeCompare(right),
      ),
    };
  }

  return { favorites: [], folders: [] };
}

/** Reads `favourite` and `favourite_folder` rows into a FavoriteStorageValue. */
async function loadFavorites(
  client: SupabaseClient,
  userId: string,
): Promise<FavoriteStorageValue> {
  const key = FAVORITES_KEY;
  const { data: folderRows, error: folderError } = await client
    .from(TableNames.FavouriteFolder)
    .select("id,name")
    .eq("user_id", userId);

  if (folderError) {
    logger.error("[Supabase] Remote favorite folders load failed", {
      key,
      error: folderError,
    });
    throw folderError;
  }

  const folderLookup = new Map(
    (folderRows ?? []).map((row) => [row.id, row.name]),
  );

  const { data, error } = await client
    .from(TableNames.Favourite)
    .select("path,label,folder,folder_id")
    .eq("user_id", userId);

  if (error) {
    logger.error("[Supabase] Remote favorites load failed", { key, error });
    throw error;
  }

  const favorites = (data ?? []).map((row) => {
    const folderName = row.folder_id
      ? folderLookup.get(row.folder_id)
      : undefined;
    const fallbackFolder = normalizeFolderName(row.folder);

    return {
      id: row.path,
      label: row.label,
      path: row.path,
      folder: folderName ?? (fallbackFolder || undefined),
    };
  });

  const folders = Array.from(
    new Set(
      (folderRows ?? [])
        .map((row) => normalizeFolderName(row.name))
        .filter(Boolean),
    ),
  ).sort((left, right) => left.localeCompare(right));

  return { favorites, folders };
}

/** Deletes all of the user's favourites and folders. */
async function removeFavorites(client: SupabaseClient, userId: string) {
  const { error: favoritesError } = await client
    .from(TableNames.Favourite)
    .delete()
    .eq("user_id", userId);

  if (favoritesError) {
    throw favoritesError;
  }

  const { error: foldersError } = await client
    .from(TableNames.FavouriteFolder)
    .delete()
    .eq("user_id", userId);

  if (foldersError) {
    throw foldersError;
  }
}

/**
 * Replaces the user's favourites: deletes all links and folders, recreates the
 * folders, then inserts the links pointing at them.
 */
async function saveFavorites(
  client: SupabaseClient,
  userId: string,
  value: unknown,
) {
  const normalizedValue = normalizeFavoriteStorageValue(value);
  const favorites = normalizedValue.favorites;
  const folderNames = Array.from(
    new Set([
      ...normalizedValue.folders,
      ...favorites
        .map((favorite) => normalizeFolderName(favorite.folder))
        .filter(Boolean),
    ]),
  );

  await removeFavorites(client, userId);

  const folderRows =
    folderNames.length > 0
      ? await client
          .from(TableNames.FavouriteFolder)
          .upsert(
            folderNames.map((name) => ({ user_id: userId, name })),
            { onConflict: "user_id,name" },
          )
          .select("id,name")
      : { data: [] as Array<{ id: string; name: string }>, error: null };

  if (folderRows.error) {
    throw folderRows.error;
  }

  const folderLookup = new Map(
    (folderRows.data ?? []).map((row) => [row.name, row.id]),
  );

  if (favorites.length === 0) {
    return;
  }

  const { error: insertError } = await client.from(TableNames.Favourite).insert(
    favorites.map((favorite) => {
      const normalizedFolder = normalizeFolderName(favorite.folder);

      return {
        user_id: userId,
        path: favorite.path,
        label: favorite.label,
        folder: normalizedFolder || null,
        folder_id: normalizedFolder
          ? (folderLookup.get(normalizedFolder) ?? null)
          : null,
      };
    }),
  );

  if (insertError) {
    throw insertError;
  }
}

/** `FAVORITES_KEY` ↔ `favourite` and `favourite_folder`. */
export const favouriteRecordTables: JsonRecordTables = {
  load: loadFavorites,
  save: saveFavorites,
  remove: removeFavorites,
};
