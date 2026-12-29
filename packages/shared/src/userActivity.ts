import { TableNames } from "@gym-pilot/shared/src/dataServices/tableNames";
import { loadAppSetting } from "./appSettingsService";
import { logger } from "./logging";
import { getSupabaseClient } from "./supabase";
import { getAuthenticatedUserId } from "./supabaseAuth";
import { looksLikeEmail } from "./utils";

/** Whether a host name is this machine. */
function isLocalhostHost(hostname?: string) {
  if (!hostname) {
    return false;
  }

  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]" ||
    hostname === "0.0.0.0" ||
    hostname.endsWith(".localhost")
  );
}

/** Describes the device, to store with an activity event. */
function getDeviceContext() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      deviceType: "unknown",
      isMobile: false,
    };
  }

  const userAgent = navigator.userAgent || "";
  const hasTouch = Boolean(
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 0,
  );
  const hasCoarsePointer =
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(pointer: coarse)").matches;

  const isMobileUserAgent = /android|iphone|ipod|ipad|mobile/i.test(userAgent);
  const isTabletUserAgent = /ipad|tablet/i.test(userAgent);

  if (isTabletUserAgent) {
    return {
      deviceType: "tablet",
      isMobile: true,
    };
  }

  if (isMobileUserAgent || hasTouch || hasCoarsePointer) {
    return {
      deviceType: "mobile",
      isMobile: true,
    };
  }

  return {
    deviceType: "desktop",
    isMobile: false,
  };
}

/** Masks an email address in a field whose name mentions email. */
function sanitizeActivityValue(key: string, value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  if (/email/i.test(key) && looksLikeEmail(value)) {
    return "*user-email-address";
  }

  return value;
}

/**
 * Builds a sanitised event data payload for a user activity record.
 * Removes sensitive fields (passwords, tokens, notes, etc.) and any email addresses.
 * Appends device context (type, mobile flag) and localhost indicator.
 *
 * @param eventData - Raw event data to sanitise and enrich.
 * @param friendlyName - Optional user display name to include in the payload.
 * @returns A sanitised payload ready for insertion into the user activity table.
 */
function buildSupabaseUserActivityEventData(
  eventData: Record<string, unknown> = {},
  friendlyName?: string | null,
) {
  const sanitizedPayload: Record<string, unknown> = { ...eventData };

  for (const key of Object.keys(sanitizedPayload)) {
    if (
      typeof key === "string" &&
      /(phone|password|pwd|token|secret|api[_-]?key|authorization|cookie|notes|details|message)/i.test(
        key,
      )
    ) {
      delete sanitizedPayload[key];
    }
  }

  for (const key of Object.keys(sanitizedPayload)) {
    const value = sanitizedPayload[key];
    sanitizedPayload[key] = sanitizeActivityValue(key, value);
  }

  if (typeof friendlyName === "string") {
    const trimmedFriendlyName = friendlyName.trim();

    if (trimmedFriendlyName) {
      sanitizedPayload.friendlyName = trimmedFriendlyName;
    }
  }

  const deviceContext = getDeviceContext();
  const hostname =
    typeof window === "undefined" ? undefined : globalThis.location?.hostname;

  return {
    ...sanitizedPayload,
    ...deviceContext,
    isLocalHost: isLocalhostHost(hostname),
  };
}

/**
 * Returns true when user activity recording is enabled in app settings.
 * Reads the `user_activity_logging_enabled` setting; defaults to true.
 */
async function shouldRecordSupabaseUserActivity() {
  const enabledValue = await loadAppSetting(
    "user_activity_logging_enabled",
    true,
  );
  return enabledValue === true || enabledValue === "true";
}

/**
 * Records a user activity event in the `gym_pilot_user_activity` table.
 * No-ops when activity logging is disabled or the Supabase client is unavailable.
 * The event data is sanitised via `buildSupabaseUserActivityEventData` before insertion.
 *
 * @param eventType - The activity event type string (e.g. `'login'`, `'view_timetable'`).
 * @param eventData - Additional context data for the event.
 * @param userId - Optional user ID. Resolves from the session when omitted.
 * @param friendlyName - Optional user display name to include in the event data.
 */
export async function recordSupabaseUserActivity(
  eventType: string,
  eventData: Record<string, unknown> = {},
  userId?: string,
  friendlyName?: string | null,
) {
  if (!(await shouldRecordSupabaseUserActivity())) {
    logger.info("[Supabase] Skipping user activity recording");
    return;
  }

  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  const resolvedUserId = userId || (await getAuthenticatedUserId(client));

  if (!resolvedUserId) {
    return;
  }

  const payload = buildSupabaseUserActivityEventData(eventData, friendlyName);

  const { error } = await client.from(TableNames.UserActivity).insert({
    user_id: resolvedUserId,
    event_type: eventType,
    event_data: payload,
  });

  if (error) {
    logger.error("[Supabase] Could not record user activity", error);
  }
}
