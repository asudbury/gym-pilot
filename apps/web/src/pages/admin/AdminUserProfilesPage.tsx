import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import {
  getSupabaseClient,
  getSupabaseAuthUserById,
  listSupabaseAuthUsers,
  loadSupabaseProfileRoles,
  logger,
  saveSupabaseProfile,
  saveSupabaseProfileRoles,
  useUsers,
} from '@gym-pilot/shared'
import type { UserRole } from '@gym-pilot/types'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AdminSectionShell } from '../../components/admin/AdminSectionShell'
import { Button } from '../../components/ui/Button'
import { StatusMessageNotification } from '../../components/ui/StatusMessageNotification'
import {
  getDisplayEmail,
  type AdminProfileRow,
} from '../../features/admin/domain/adminUtils'
import {
  createInitialProfileDraft,
  EMPTY_PROFILE_DRAFT,
  mapProfileRow,
  type ProfileDraft,
} from '../../features/admin/domain/userProfiles'
import { StoredTimestamp } from '../../components/admin/StoredTimestamp'
import { UserProfileForm } from './UserProfileForm'

/** Every profile row, with roles and sign-in emails filled in. */
async function loadAdminProfileRows(): Promise<
  { rows: AdminProfileRow[] } | { error: string }
> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase is not configured for this session.' }
  }

  const { data, error } = await client.from(TableNames.Profile).select('*')
  if (error) {
    logger.error('[AdminUserProfiles] Could not load profile rows', error)
    return { error: error.message }
  }

  const authUsers = await listSupabaseAuthUsers()
  const emailLookup = new Map(
    authUsers.map((user) => [user.id, user.email ?? null]),
  )

  const rolesLookup = new Map<string, UserRole[]>()
  for (const row of data ?? []) {
    // eslint-disable-next-line no-await-in-loop
    rolesLookup.set(row.user_id, await loadSupabaseProfileRoles(row.user_id))
  }

  return {
    rows: (data ?? []).map((row) =>
      mapProfileRow(
        { ...row, roles: rolesLookup.get(row.user_id) ?? [] },
        emailLookup,
      ),
    ),
  }
}

/** Saves a profile's roles. Returns an error message, or null on success. */
async function saveProfileRoles(
  profileId: string,
  roles: UserRole[],
): Promise<string | null> {
  // Roles reference the auth user, so saving them without one would fail.
  if (!(await getSupabaseAuthUserById(profileId))) {
    return `Cannot save roles: no auth user with id ${profileId} exists. Create the auth user first via the Admin Create User page.`
  }

  try {
    await saveSupabaseProfileRoles(roles, profileId)
    return null
  } catch (err) {
    logger.error('[AdminUserProfiles] Could not save profile roles', err)
    return 'Could not save roles: database constraint error.'
  }
}

/** The profile columns to save from an edited draft. */
function buildProfilePayload(draft: ProfileDraft, trimmedName: string) {
  const gymClubId = String(draft.gymClubId ?? '')
  return {
    friendly_name: trimmedName,
    application_name: draft.applicationName.trim() || null,
    gym_brand: draft.gymClubId ? 'Virgin' : draft.gymBrand.trim() || null,
    gym_club_id: /^\d+$/.test(gymClubId) ? Number(gymClubId) : null,
    account_tier: draft.accountTier || 'free',
    access_ends_at: draft.accessEndsAt
      ? new Date(draft.accessEndsAt).toISOString()
      : null,
    is_frozen: draft.isFrozen,
    trainer_id: draft.trainerId ?? null,
    must_change_password: draft.mustChangePassword,
  }
}

/** Builds the app's login URL with the email pre-filled. */
function buildInviteUrl(email: string): string {
  const basePath =
    import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL
  const inviteUrl = new URL(`${globalThis.location.origin}${basePath}`)
  inviteUrl.hash = `#/login?email=${encodeURIComponent(email)}`
  return inviteUrl.toString()
}

/** A user's profile details, for an admin to manage. */
export function AdminUserProfilesPage() {
  const navigate = useNavigate()
  const { userId } = useParams<{ userId: string }>()
  const { users } = useUsers()
  const [profileRows, setProfileRows] = useState<AdminProfileRow[]>([])
  const [drafts, setDrafts] = useState<Record<string, ProfileDraft>>({})
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(
    userId ?? null,
  )
  const [statusMessage, setStatusMessage] = useState('')
  const [statusType, setStatusType] = useState<'info' | 'error' | 'success'>(
    'info',
  )
  const [savingProfileId, setSavingProfileId] = useState<string | null>(null)
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null)

  const refreshProfiles = async () => {
    setStatusMessage('')
    setStatusType('info')

    const result = await loadAdminProfileRows()
    if ('error' in result) {
      setStatusMessage(result.error)
      setStatusType('error')
      return
    }

    const nextRows = result.rows
    setProfileRows(nextRows)
    setDrafts((current) => {
      const nextDrafts: Record<string, ProfileDraft> = { ...current }

      nextRows.forEach((row) => {
        nextDrafts[row.id] = createInitialProfileDraft(row)
      })

      return nextDrafts
    })
  }

  useEffect(() => {
    void refreshProfiles()
  }, [])

  const selectedProfile =
    profileRows.find(
      (profile) => profile.id === (userId ?? localSelectedId ?? ''),
    ) ?? profileRows[0]

  const selectedDraft = useMemo(() => {
    if (!selectedProfile) return null
    return drafts[selectedProfile.id] ?? null
  }, [selectedProfile, drafts])
  const updateDraft = (profileId: string, patch: Partial<ProfileDraft>) => {
    setDrafts((current) => ({
      ...current,
      [profileId]: {
        ...(current[profileId] ?? EMPTY_PROFILE_DRAFT),
        ...patch,
      },
    }))
  }

  const showError = (message: string) => {
    setStatusMessage(message)
    setStatusType('error')
  }

  /** Copies a login link with the user's email filled in. */
  const handleCopyInviteLink = async (profile: AdminProfileRow) => {
    const email = profile.email?.trim()
    if (!email) {
      showError(
        'This user does not have an email address to generate an invite link for.',
      )
      return
    }

    try {
      await navigator.clipboard.writeText(buildInviteUrl(email))
      setCopiedUserId(profile.id)
      globalThis.setTimeout(
        () =>
          setCopiedUserId((current) =>
            current === profile.id ? null : current,
          ),
        1500,
      )
    } catch {
      showError('Could not copy the invite link. Please try again.')
    }
  }

  const handleSaveProfile = async (profile: AdminProfileRow) => {
    const draft = drafts[profile.id]

    if (!draft) {
      return
    }

    const trimmedName = draft.name.trim()

    if (!trimmedName) {
      setStatusMessage('Display name cannot be empty.')
      setStatusType('error')
      return
    }

    try {
      setSavingProfileId(profile.id)

      await saveSupabaseProfile(
        buildProfilePayload(draft, trimmedName),
        profile.id,
      )

      const rolesError = await saveProfileRoles(profile.id, draft.roles)
      if (rolesError) {
        setStatusMessage(rolesError)
        setStatusType('error')
        return
      }

      await refreshProfiles()
      setStatusMessage(`Profile updated for ${trimmedName}.`)
      setStatusType('success')
      void navigate('/admin/users', {
        replace: true,
        state: { statusMessage: `Profile updated for ${trimmedName}.` },
      })
    } catch (err) {
      logger.error('[AdminUserProfiles] Could not save profile', err)
      setStatusMessage('Could not save the profile changes.')
      setStatusType('error')
    } finally {
      setSavingProfileId(null)
    }
  }

  const selectedTitle = selectedProfile
    ? `User profile: ${selectedProfile.name}`
    : 'User profile'
  const isSavingSelected = savingProfileId === selectedProfile?.id
  const inviteButtonLabel =
    copiedUserId === selectedProfile?.id
      ? 'Invite link copied'
      : 'Copy invite link'

  return (
    <AdminSectionShell
      title={selectedTitle}
      subtitle="Manage profile details for the selected user"
      backTo="/admin/users"
      backLabel="Back to user admin"
      className="max-w-5xl"
    >
      <div className="space-y-2 p-0 md:space-y-4 md:rounded-2xl md:border md:border-slate-200 md:bg-slate-50 md:p-4">
        <div className="m-0 bg-white p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4">
          {profileRows.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">
              No profiles available yet.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="col-span-1 space-y-2">
                {profileRows.map((p) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSelectedId(p.id)
                        void navigate(`/admin/users/profiles/${p.id}`)
                      }}
                      className={`w-full text-left rounded-2xl border px-4 py-3 ${
                        selectedProfile?.id === p.id
                          ? 'border-slate-400 bg-slate-100'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-800">
                        {p.name}
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        {getDisplayEmail(p.email)}
                      </div>
                      <div className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-500">
                        {p.roles.join(', ')}
                      </div>
                    </button>

                    <Button
                      onClick={() => {
                        setLocalSelectedId(p.id)
                        void navigate(`/admin/users/profiles/${p.id}`)
                      }}
                      tone="chip"
                      className="ml-1 px-1 text-sm leading-none text-slate-500 hover:text-slate-700"
                      aria-label={`Edit ${p.name}`}
                    >
                      ✎
                    </Button>
                  </div>
                ))}
              </div>
              <div className="col-span-2">
                {selectedProfile ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <label className="block text-sm font-medium text-slate-700">
                        Email address
                        <p className="mt-1 text-lg font-semibold text-slate-700">
                          {getDisplayEmail(selectedProfile.email)}
                        </p>
                      </label>

                      {selectedDraft ? (
                        <UserProfileForm
                          profile={selectedProfile}
                          draft={selectedDraft}
                          users={users}
                          onUpdate={(patch) =>
                            updateDraft(selectedProfile.id, patch)
                          }
                        />
                      ) : null}

                      <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
                        <p className="text-sm font-medium text-slate-700">
                          Login activity
                        </p>
                        <div className="mt-2 space-y-1 text-sm text-slate-600">
                          <p>
                            <span className="font-medium text-slate-700">
                              Last login:
                            </span>{' '}
                            <StoredTimestamp
                              value={selectedProfile.lastLoggedInAt}
                            />
                          </p>
                          <p>
                            <span className="font-medium text-slate-700">
                              Previous login:
                            </span>{' '}
                            <StoredTimestamp
                              value={selectedProfile.previousLastLoggedInAt}
                            />
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          tone="chip"
                          onClick={() =>
                            void handleCopyInviteLink(selectedProfile)
                          }
                        >
                          {inviteButtonLabel}
                        </Button>

                        <Button
                          tone="chip"
                          onClick={() =>
                            void navigate(
                              `/admin/users/profiles/${selectedProfile.id}/activity`,
                            )
                          }
                        >
                          View activity
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-col items-start gap-2">
                      <div className="flex flex-col items-start gap-2">
                        <Button
                          tone="blue"
                          onClick={() =>
                            void handleSaveProfile(selectedProfile)
                          }
                          className="px-4 py-2"
                          disabled={isSavingSelected}
                        >
                          {isSavingSelected ? 'Saving…' : 'Save profile'}
                        </Button>
                        {statusMessage ? (
                          <StatusMessageNotification
                            message={statusMessage}
                            tone={statusType}
                            className="mt-2"
                          />
                        ) : null}
                      </div>
                    </div>
                  </>
                ) : (
                  <StatusMessageNotification
                    message="No profile found"
                    tone="error"
                    className="mt-2"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminSectionShell>
  )
}
