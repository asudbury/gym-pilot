/** What a user can do in the app. A user can have several. */
export type UserRole = "admin" | "trainer" | "client" | "guest";
/** Account tiers, lowest first. */
export type AccountTier = "free" | "bronze" | "silver" | "gold";

/** Someone who uses the app. */
export type User = {
  id: string;
  name: string;
  slug: string;
  role?: UserRole;
  roles: UserRole[];
  trainerId?: string | null;
  applicationName?: string | null;
  gymBrand?: string | null;
  gymName?: string | null;
  accountTier?: AccountTier | null;
  accessEndsAt?: string | null;
  isFrozen?: boolean;
  last_sign_in_at?: string | null; // Add last_sign_in_at from Supabase User
};
