import {
  buildAppSettingsMap,
  getDefaultAppSettings,
  type AppSettingKey,
  type AppSettingValue,
} from "./appSettings";
import { TableNames } from "./dataServices/tableNames";
import { logger } from "./logging";
import { getSupabaseClient } from "./supabase";

/** Loads the app settings, or the defaults when they cannot be loaded. */
export async function loadAppSettings(): Promise<
  Record<string, AppSettingValue>
> {
  const client = getSupabaseClient();

  if (!client) {
    return getDefaultAppSettings();
  }

  const { data, error } = await client
    .from(TableNames.AppSetting)
    .select("setting_key, setting_value");

  if (error) {
    logger.warn("[Supabase] Could not load app settings", error);
    return getDefaultAppSettings();
  }

  return buildAppSettingsMap(data ?? []);
}

/**
 * Loads one setting. A missing one gets its default; `fallback` is only for
 * keys without a default.
 */
export async function loadAppSetting(
  key: AppSettingKey,
  fallback?: AppSettingValue,
): Promise<AppSettingValue> {
  const settings = await loadAppSettings();
  const defaultSettings = getDefaultAppSettings();
  // Stored settings can lack keys the types say are present.
  if (key in settings || key in defaultSettings) {
    return settings[key] ?? defaultSettings[key];
  }
  return fallback ?? null;
}

/** Saves one setting to the `app_setting` table. */
export async function saveAppSetting(
  key: AppSettingKey,
  value: AppSettingValue,
) {
  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  const { error } = await client
    .from(TableNames.AppSetting)
    .upsert(
      { setting_key: key, setting_value: value },
      { onConflict: "setting_key" },
    );

  if (error) {
    logger.error("[Supabase] Could not save app setting", error);
  }
}

/** Saves several settings at once. */
export async function saveAppSettings(
  settings: Record<string, AppSettingValue>,
) {
  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  await Promise.all(
    Object.entries(settings).map(([key, value]) =>
      saveAppSetting(key as AppSettingKey, value),
    ),
  );
}
