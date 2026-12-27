/**
 * Loading and saving plans and assignments, and working out who is signed in,
 * for `PlanProvider`.
 */
import type { Assignment, Plan, UserRole } from "@gym-pilot/types";
import { ASSIGNMENTS_KEY, PLANS_KEY } from "../storageKeys";
import { DexiePersistence, listJsonRecords } from "../storage";
import { normalizeUserRoles } from "../utils";
import { normalizeAssignment, normalizePlan } from "./planNormalization";
import type { PlanViewer } from "./planVisibility";

const persistence = new DexiePersistence();

/** Written by the web app's authStorage for the current browser tab. */
const CURRENT_USER_ID_STORAGE_KEY = "gym-pilot-current-user-id";
const AUTH_SESSION_KEY = "gym-pilot-auth-session";
/** The id the web app uses when sign-in is bypassed in development. */
const BYPASS_USER_ID = "mvp-bypass";

function getCurrentUserIdFromSessionStorage(): string | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  return (
    window.sessionStorage.getItem(CURRENT_USER_ID_STORAGE_KEY)?.trim() ||
    undefined
  );
}

/**
 * The signed-in user's id and roles. The tab's sessionStorage id wins over the
 * stored auth session's id; roles always come from the stored auth session.
 */
export async function resolveCurrentViewer(): Promise<PlanViewer> {
  const storedSession = await persistence.load<Partial<PlanViewer> | null>(
    AUTH_SESSION_KEY,
    null,
  );
  const id = getCurrentUserIdFromSessionStorage() || storedSession?.id?.trim();

  if (!id) {
    return {};
  }

  const storedRoles = Array.isArray(storedSession?.roles)
    ? normalizeUserRoles(storedSession.roles)
    : [];
  const fallbackRole: UserRole | undefined =
    storedSession?.role && normalizeUserRoles([storedSession.role])[0]
      ? storedSession.role
      : id === BYPASS_USER_ID
        ? "admin"
        : undefined;
  const roles =
    storedRoles.length > 0 ? storedRoles : fallbackRole ? [fallbackRole] : [];

  return { id, role: roles[0], roles };
}

/**
 * Plans saved under `PLANS_KEY`, plus any saved under older per-user keys
 * (`PLANS_KEY:<userId>`). Duplicates are dropped, keeping the first copy.
 */
export async function loadStoredPlans(): Promise<Plan[]> {
  const keys = new Set<string>([PLANS_KEY]);

  for (const record of await listJsonRecords()) {
    if (
      typeof record.key === "string" &&
      record.key.startsWith(`${PLANS_KEY}:`)
    ) {
      keys.add(record.key);
    }
  }

  const collections = await Promise.all(
    [...keys].map((key) => persistence.load<Plan[]>(key, [])),
  );
  const uniquePlans = new Map<string, Plan>();

  for (const collection of collections) {
    for (const plan of Array.isArray(collection) ? collection : []) {
      const normalized = normalizePlan(plan);

      if (!uniquePlans.has(normalized.id)) {
        uniquePlans.set(normalized.id, normalized);
      }
    }
  }

  return [...uniquePlans.values()];
}

export async function loadStoredAssignments(): Promise<Assignment[]> {
  const stored = await persistence.load<Assignment[]>(ASSIGNMENTS_KEY, []);

  return Array.isArray(stored) ? stored.map(normalizeAssignment) : [];
}

export function savePlans(plans: Plan[]): Promise<void> {
  return persistence.save(PLANS_KEY, plans);
}

export function saveAssignments(assignments: Assignment[]): Promise<void> {
  return persistence.save(ASSIGNMENTS_KEY, assignments);
}
