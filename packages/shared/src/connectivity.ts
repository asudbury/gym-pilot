/** Returns true when the browser reports that it has no network connection. */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

const NETWORK_ERROR_PATTERN =
  /failed to fetch|fetch failed|networkerror|network request failed|load failed|network connection was lost|internet connection appears to be offline/i;

/**
 * Returns true when an error means the backend could not be reached, as opposed
 * to the backend rejecting the request. Covers thrown fetch errors, Supabase
 * auth retry errors and PostgREST errors that wrap a fetch failure.
 */
export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const { name, message } = error as { name?: unknown; message?: unknown };

  return (
    name === "AuthRetryableFetchError" ||
    (typeof message === "string" && NETWORK_ERROR_PATTERN.test(message))
  );
}
