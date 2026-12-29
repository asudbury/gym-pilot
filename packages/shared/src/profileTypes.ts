/** Shapes of `gym_pilot_profile` data as the app reads and writes it. */
import type { UserRole } from "@gym-pilot/types";

/** Account tiers, lowest first. */
export type SupabaseAccessTier = "free" | "bronze" | "silver" | "gold";

/** A user's profile in app-friendly form. Missing values are null or false. */
export type SupabaseProfileSnapshot = {
  friendlyName: string | null;
  applicationName: string | null;
  gymBrand: string | null;
  email: string | null;
  gymName: string | null;
  gymClubId: string | null;
  accountTier: SupabaseAccessTier;
  accessEndsAt: string | null;
  isFrozen: boolean;
  lastLoggedInAt: string | null;
  previousLastLoggedInAt: string | null;
  mustChangePassword: boolean;
  termsAccepted: boolean;
  termsAcceptedAt: string | null;
  roles: UserRole[];
  trainerId: string | null;
};

/** Columns that can be written to `gym_pilot_profile`. */
export type SupabaseProfileUpdatePayload = Partial<{
  friendly_name: string | null;
  application_name: string | null;
  gym_brand: string | null;
  email: string | null;
  gym_name: string | null;
  gym_club_id: number | null;
  /** Normally a `SupabaseAccessTier`, but stored as free text. */
  account_tier: string | null;
  access_ends_at: string | null;
  is_frozen: boolean;
  must_change_password: boolean;
  terms_accepted: boolean;
  terms_accepted_at: string | null;
  trainer_id: string | null;
}>;

/** One row of the profile list, with roles from `gym_pilot_user_role`. */
export type SupabaseProfile = {
  id: string;
  user_id: string;
  friendly_name: string | null;
  application_name: string | null;
  gym_brand: string | null;
  gym_name: string | null;
  account_tier: string | null;
  access_ends_at: string | null;
  is_frozen: boolean;
  roles: string[] | null;
  trainer_id: string | null;
  must_change_password: boolean;
  created_at?: string;
  updated_at?: string;
};
