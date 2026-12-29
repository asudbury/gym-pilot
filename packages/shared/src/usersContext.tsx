/**
 * React context holding the user list: every profile the signed-in user may
 * read from Supabase (row-level security decides which). It loads on mount
 * and again whenever the web app fires `gym-pilot-auth-updated`.
 */
import type { User } from "@gym-pilot/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { listSupabaseProfiles } from "./profileDirectory";
import { logger } from "./logging";
import { normalizeUserRoles } from "./utils";

type UsersContextValue = {
  users: User[];
  /** Reloads the list, for example after an admin creates a user. */
  refreshUsers: () => Promise<void>;
};

const UsersContext = createContext<UsersContextValue | undefined>(undefined);

/** Fired by the web app whenever the signed-in user changes. */
const AUTH_UPDATED_EVENT = "gym-pilot-auth-updated";

/** "Jane O'Brien" → "jane-o-brien"; falls back to "user". */
export function buildUserSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replaceAll(/[^a-z0-9]+/g, "-")
      .replaceAll(/(^-|-$)/g, "") || "user"
  );
}

type Profile = Awaited<ReturnType<typeof listSupabaseProfiles>>[number];

/** Converts a profile row to a user. The name falls back to the user id. */
export function profileToUser(profile: Profile): User {
  const roles = normalizeUserRoles(profile.roles);
  const name = profile.friendly_name?.trim() || profile.user_id;

  return {
    id: profile.user_id,
    name,
    slug: buildUserSlug(name),
    role: roles[0] ?? "client",
    roles,
    trainerId: profile.trainer_id ?? null,
    applicationName: profile.application_name?.trim() || null,
    gymBrand: profile.gym_brand?.trim() || null,
    gymName: null,
  };
}

/** Provides the list of users to the app. */
export function UsersProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [users, setUsers] = useState<User[]>([]);
  // Only the newest request may set the list, so a slow response for a
  // previous sign-in cannot overwrite a newer one.
  const latestRequest = useRef(0);

  const refreshUsers = useCallback(async () => {
    const request = ++latestRequest.current;

    try {
      const profiles = await listSupabaseProfiles();

      if (request === latestRequest.current) {
        setUsers(profiles.map(profileToUser));
      }
    } catch (error) {
      logger.error("[UsersContext] Could not load users", { error });
    }
  }, []);

  useEffect(() => {
    const handleAuthUpdated = () => void refreshUsers();

    void refreshUsers();
    globalThis.addEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated);

    return () =>
      globalThis.removeEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated);
  }, [refreshUsers]);

  const value = useMemo(() => ({ users, refreshUsers }), [users, refreshUsers]);

  return (
    <UsersContext.Provider value={value}>{children}</UsersContext.Provider>
  );
}

/** Returns the users. Throws outside a `UsersProvider`. */
export function useUsers() {
  const context = useContext(UsersContext);

  if (!context) {
    throw new Error("useUsers must be used within a UsersProvider");
  }

  return context;
}
