import {
  buildAppSettingsMap,
  getDefaultAppSettings,
  type AppSettingKey,
  type AppSettingValue,
} from "./appSettings";
import { TableNames } from "./dataServices/tableNames";
import { logger } from "./logging";
import { getSupabaseClient } from "./supabase";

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
