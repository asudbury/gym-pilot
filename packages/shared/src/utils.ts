import type { UserRole } from "@gym-pilot/types";

/**
 * Returns a random version 4 UUID.
 *
 * `crypto.randomUUID` only exists on secure (https or localhost) pages, so on
 * other pages the UUID is built from `crypto.getRandomValues`, which is
 * available everywhere.
 */
export function createUUID(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4),
    hex.slice(4, 6),
    hex.slice(6, 8),
    hex.slice(8, 10),
    hex.slice(10, 16),
  ]
    .map((group) => group.join(""))
    .join("-");
}

/** Whether the text is a UUID. */
export function isValidUuid(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

const KNOWN_ROLES: ReadonlySet<string> = new Set([
  "admin",
  "trainer",
  "client",
  "guest",
]);

/**
 * Keeps only known roles. With none left, returns `fallbackRole` or, without
 * one, `client`.
 */
export function normalizeUserRoles(
  roles?: string[] | null,
  fallbackRole?: UserRole,
): UserRole[] {
  const knownRoles = (roles ?? []).filter((role): role is UserRole =>
    KNOWN_ROLES.has(String(role)),
  );

  if (knownRoles.length > 0) {
    return knownRoles;
  }
  return fallbackRole ? [fallbackRole] : ["client"];
}

/** Joins class names, skipping empty and false ones. */
export function classNames(
  ...classes: Array<string | boolean | null | undefined>
): string {
  return classes
    .filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    )
    .join(" ");
}

/**
 * True when the text contains something shaped like an email address: an "@"
 * with text before it, then a "." with text on both sides. Written without a
 * regular expression so long input cannot cause slow backtracking.
 */
export function looksLikeEmail(value: string): boolean {
  const atIndex = value.indexOf("@", 1);
  if (atIndex === -1) {
    return false;
  }
  const dotIndex = value.indexOf(".", atIndex + 2);
  return dotIndex !== -1 && dotIndex < value.length - 1;
}
