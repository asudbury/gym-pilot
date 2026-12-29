import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import {
  createSupabaseAdminAuthUser,
  getSupabaseClient,
  logger,
  saveSupabaseProfile,
  saveSupabaseProfileRoles,
  useUsers,
} from '@gym-pilot/shared'
import type { UserRole } from '@gym-pilot/types'
import { AdminSectionShell } from '../../components/admin/AdminSectionShell'
import { Panel } from '../../components/ui/Panel'
import { SectionPanel } from '../../components/ui/SectionPanel'
import { GymClubSelector } from '../../components/GymClubSelector'
import {
  buildCreateUserProfilePayload,
  getCreateUserRoleOptions,
} from '../../features/admin/domain/createUser'
import { StatusMessageNotification } from '../../components/ui/StatusMessageNotification'

type StatusMessageState = {
  text: string
  tone: 'success' | 'error'
}

/** Whether an error message is about credentials or an auth session. */
function isSupabaseAuthCredentialError(message?: string) {
  if (!message) {
    return false
  }

  return /invalid login credentials|jwt|token|session/i.test(message)
}

/**
 * Turns what was typed into an email address, making up a gym-pilot.local one
 * when it is not an address.
 */
function normalizeAdminEmail(email: string) {
  const trimmedEmail = email.trim().toLowerCase()

  if (!trimmedEmail) {
    return `user-${globalThis.crypto?.randomUUID?.() ?? Date.now()}@gym-pilot.local`
  }

  if (trimmedEmail.includes('@')) {
    return trimmedEmail
  }

  return `${
    trimmedEmail.replaceAll(/\s+/g, '.').replaceAll(/[^a-z0-9._-]/g, '') ||
    'user'
  }@gym-pilot.local`
}

/** Copies a sign-in link with the email filled in. Failures are ignored. */
async function copyInviteLink(email: string) {
  try {
    const basePath =
      import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL
    const inviteUrl = new URL(`${globalThis.location.origin}${basePath}`)
    inviteUrl.hash = `#/login?email=${encodeURIComponent(email)}`
    await navigator.clipboard.writeText(inviteUrl.toString())
  } catch {
    // Clipboard access can be refused; the user is still created.
  }
}

/** Form for creating a user. */
export function AdminCreateUserPage() {
  const navigate = useNavigate()
  const { refreshUsers, users } = useUsers()
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [tempPassword, setTempPassword] = useState('')
  const [newUserRoles, setNewUserRoles] = useState<UserRole[]>(['client'])
  const [selectedTrainerId, setSelectedTrainerId] = useState<string>('')
  const [accountTier, setAccountTier] = useState<string>('free')
  const [accessEndsAt, setAccessEndsAt] = useState<string>('')
  const [isFrozen, setIsFrozen] = useState(false)
  const [mustChangePasswordFlag, setMustChangePasswordFlag] = useState(true)
  const [selectedGymClubId, setSelectedGymClubId] = useState<string>('')
  const [sendInviteLink, setSendInviteLink] = useState(false)
  const [showTempPassword, setShowTempPassword] = useState(false)
  const [statusMessage, setStatusMessage] = useState<StatusMessageState | null>(
    null,
  )

  const trainerOptions = useMemo(
    () => users.filter((user) => user.roles.includes('trainer')),
    [users],
  )
  const roleOptions = useMemo(() => getCreateUserRoleOptions(), [])

  const handleCreateUser = async () => {
    const resolvedDisplayName =
      newUserName.trim() || newUserEmail.trim() || 'New user'
    const showError = (text: string) =>
      setStatusMessage({ text, tone: 'error' })

    // Check everything before creating the sign-in account, so a failed check
    // never leaves an account without a profile.
    if (!tempPassword.trim()) {
      showError('Enter a temporary password: the new user needs it to sign in.')
      return
    }

    if (accessEndsAt) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      if (new Date(accessEndsAt) < today) {
        showError('Access end date must not be in the past.')
        return
      }
    }

    if (
      newUserRoles.includes('admin') &&
      !globalThis.confirm('You are about to create an admin account. Continue?')
    ) {
      return
    }

    const client = getSupabaseClient({
      persistSession: false,
      autoRefreshToken: false,
    })

    if (!client) {
      showError('Could not create the user: Supabase is not available.')
      return
    }

    let newUserId: string

    try {
      const authUser = await createSupabaseAdminAuthUser({
        email: normalizeAdminEmail(newUserEmail.trim() || resolvedDisplayName),
        password: tempPassword,
        passwordChangeRequired: mustChangePasswordFlag,
      })
      newUserId = authUser.id
    } catch (error) {
      logger.error(
        '[AdminCreateUser] Could not create Supabase auth user',
        error,
      )
      setTempPassword('')
      showError(
        error instanceof Error
          ? `Could not create user: ${error.message}`
          : 'Could not create user.',
      )
      return
    }

    const profilePayload = buildCreateUserProfilePayload({
      displayName: resolvedDisplayName,
      roles: newUserRoles,
      selectedTrainerId,
      accountTier,
      accessEndsAt: accessEndsAt || null,
      isFrozen,
      mustChangePassword: mustChangePasswordFlag,
      gymClubId: selectedGymClubId || null,
      gymBrand: selectedGymClubId ? 'Virgin' : null,
    })

    try {
      await saveSupabaseProfile(profilePayload, newUserId)
      await saveSupabaseProfileRoles(newUserRoles, newUserId, client)
    } catch (profileError) {
      logger.error(
        '[AdminCreateUser] Could not create Supabase profile row',
        profileError,
      )
      showError(
        isSupabaseAuthCredentialError((profileError as Error).message)
          ? 'Could not create the profile row: Your admin session has expired. Sign in again and retry.'
          : String(profileError),
      )
      return
    }

    if (sendInviteLink) {
      await copyInviteLink(newUserEmail.trim() || resolvedDisplayName)
    }

    await refreshUsers()

    setNewUserName('')
    setNewUserEmail('')
    setTempPassword('')
    setNewUserRoles(['client'])
    setSelectedTrainerId('')
    setSelectedGymClubId('')
    setAccountTier('free')
    setAccessEndsAt('')
    setIsFrozen(false)
    setMustChangePasswordFlag(true)
    setStatusMessage({ text: 'User created successfully.', tone: 'success' })
    void navigate('/admin/users', { replace: true })
  }

  return (
    <AdminSectionShell
      title="Create user"
      subtitle="Create a new user and assign roles"
      backTo="/admin/users"
      backLabel="Back to user admin"
      className="max-w-3xl"
      icon="user"
    >
      <SectionPanel>
        <Panel className="space-y-3">
          <input
            value={newUserEmail}
            onChange={(event) => setNewUserEmail(event.target.value)}
            placeholder="Email address or login name"
            autoComplete="off"
            name="new-user-email"
            spellCheck={false}
            data-lpignore="true"
            data-form-type="other"
            className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
          />
          <div className="relative">
            <input
              type={showTempPassword ? 'text' : 'password'}
              value={tempPassword}
              onChange={(event) => setTempPassword(event.target.value)}
              placeholder="Temporary password"
              autoComplete="new-password"
              name="temporary-password"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 pr-20 text-sm text-slate-700"
            />
            <button
              type="button"
              onClick={() => setShowTempPassword((value) => !value)}
              className="absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-slate-600 transition hover:text-slate-900"
            >
              {showTempPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            type="text"
            value={newUserName}
            onChange={(event) => setNewUserName(event.target.value)}
            placeholder="Display name (optional)"
            autoComplete="name"
            name="name"
            className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
          />

          <div className="flex flex-wrap gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            {roleOptions.map((role) => {
              const checked = newUserRoles.includes(role)

              return (
                <label
                  key={role}
                  className="flex items-center gap-1 rounded-full px-2 py-1"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setNewUserRoles((current) => {
                        if (current.includes(role)) {
                          return current.filter((value) => value !== role)
                        }

                        return [...current, role]
                      })
                    }}
                  />
                  <span className="capitalize">{role}</span>
                </label>
              )
            })}
          </div>

          {newUserRoles.includes('client') ? (
            <label className="block text-sm font-medium text-slate-700">
              Assigned trainer
              <select
                value={selectedTrainerId}
                onChange={(event) => setSelectedTrainerId(event.target.value)}
                className="mt-1 w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">No trainer assigned</option>
                {trainerOptions.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block text-sm font-medium text-slate-700">
            Account tier
            <select
              value={accountTier}
              onChange={(event) => setAccountTier(event.target.value)}
              className="mt-1 w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="free">Free</option>
              <option value="bronze">Bronze</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
            </select>
          </label>

          <label
            htmlFor="create-user-gym-club"
            className="block text-sm font-medium text-slate-700"
          >
            Gym club (optional)
            <GymClubSelector
              id="create-user-gym-club"
              value={selectedGymClubId}
              onChange={(next) => setSelectedGymClubId(next)}
              placeholder="Search for club (Virgin only)"
            />
          </label>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={mustChangePasswordFlag}
              onChange={(e) => setMustChangePasswordFlag(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Require password change on first sign-in</span>
          </label>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isFrozen}
              onChange={(e) => setIsFrozen(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Freeze account</span>
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Access ends at (optional)
            <input
              type="date"
              value={accessEndsAt}
              onChange={(e) => setAccessEndsAt(e.target.value)}
              className="mt-1 w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            />
          </label>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={sendInviteLink}
              onChange={(e) => setSendInviteLink(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Copy invite link to clipboard after creation</span>
          </label>

          <div className="flex flex-col items-start gap-2">
            <Button
              tone="emerald"
              onClick={() => void handleCreateUser()}
              className="px-4 py-2"
            >
              Create user
            </Button>
            {statusMessage ? (
              <StatusMessageNotification
                message={statusMessage.text}
                tone={statusMessage.tone}
                className="mt-2"
              />
            ) : null}
          </div>
        </Panel>
      </SectionPanel>
    </AdminSectionShell>
  )
}
