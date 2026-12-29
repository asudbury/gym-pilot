import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { PageCard } from '../components/PageCard'
import { Heading1 } from '../components/Typography'
import { appTokens } from '../constants/tokens'
import { Button } from '../components/ui/Button'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import {
  getSupabaseClient,
  logger,
  recordSupabaseUserActivity,
  saveSupabaseProfileFlag,
} from '@gym-pilot/shared'
import { recordWelcomeJourneyActivity } from '../features/auth/domain/welcomeJourneyLogging'
import { validateNewPassword } from '../features/auth/domain/newPasswordValidation'
import { handlePostSignInLogic } from '../features/auth/domain/postSignInLogic'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'

type SupabaseClientInstance = NonNullable<ReturnType<typeof getSupabaseClient>>
type ResetSource = 'reset_link' | 'signed_in_flow'

/**
 * Signs in with the tokens from a reset link, or checks there is a session
 * when the user is already signed in. Returns the error, or null.
 */
async function restoreResetSession(
  client: SupabaseClientInstance,
  tokens: { accessToken: string; refreshToken: string } | null,
): Promise<unknown> {
  if (tokens) {
    const { error } = await client.auth.setSession({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
    })
    return error
  }

  const {
    data: { session },
    error,
  } = await client.auth.getSession()
  return session ? error : new Error('No active session found.')
}

/** Logs that the user set a new password. */
async function recordPasswordResetSuccess(
  user: { id: string; email?: string | null },
  source: ResetSource,
) {
  const email = user.email ?? null
  await recordWelcomeJourneyActivity(
    'welcome_journey_password_reset',
    { step: 'reset_password', outcome: 'succeeded', source },
    user.id,
    email,
  )
  await recordSupabaseUserActivity('password_set', { source }, user.id, email)
}

/** Clears must_change_password, giving up after two seconds. */
async function clearMustChangePasswordFlag() {
  try {
    await Promise.race([
      saveSupabaseProfileFlag('must_change_password', false),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ])
  } catch (err) {
    logger.warn(
      '[ResetPassword] Could not persist must_change_password flag',
      err,
    )
  }
}

/** Form for setting a new password. */
export function ResetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordRules, setPasswordRules] = useState({
    length: false,
    lower: false,
    upper: false,
    number: false,
    special: false,
  })
  const [statusMessageText, setStatusMessageText] = useState('')
  const [statusTone, setStatusTone] = useState<'default' | 'error'>('default')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const accessToken = useMemo(
    () => searchParams.get('access_token') || '',
    [searchParams],
  )
  const refreshToken = useMemo(
    () => searchParams.get('refresh_token') || '',
    [searchParams],
  )
  const hasResetTokens = Boolean(accessToken && refreshToken)
  const from = useMemo(() => {
    const state = location.state as { from?: { pathname?: string } } | null
    return state?.from?.pathname || '/'
  }, [location.state])

  const finishPasswordReset = async (
    client: SupabaseClientInstance,
    source: ResetSource,
  ) => {
    try {
      const { data: authUserData } = await client.auth.getUser()
      const user = authUserData.user

      if (!user) {
        setStatusMessageText('Password updated successfully.')
        setStatusTone('default')
        void navigate(from, { replace: true })
        return
      }

      await recordPasswordResetSuccess(user, source)
      // Clear the flag before the post-sign-in checks, or they send the
      // user straight back to this page.
      await clearMustChangePasswordFlag()

      await handlePostSignInLogic({
        user,
        email: user.email ?? '',
        from,
        navigate,
        setAuthMessage: setStatusMessageText,
        setAuthMessageTone: setStatusTone,
      })
    } catch (error) {
      logger.warn(
        '[ResetPassword] Error during post-password-update logic',
        error,
      )
      setStatusMessageText(
        'Password updated successfully, but there was an issue with post-login checks. Please refresh or try again.',
      )
      setStatusTone('error')
      void navigate(from, { replace: true })
    }
  }

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setStatusMessageText('')
    setStatusTone('default')

    const source: ResetSource = hasResetTokens ? 'reset_link' : 'signed_in_flow'
    const fail = (message: string, clearPassword: boolean) => {
      setStatusMessageText(message)
      setStatusTone('error')
      setIsSubmitting(false)
      if (clearPassword) {
        setPassword('')
      }
      setConfirmPassword('')
    }

    const problem = validateNewPassword(
      password,
      confirmPassword,
      passwordRules,
    )
    if (problem) {
      fail(problem.message, problem.clearPassword)
      return
    }

    const client = getSupabaseClient()
    if (!client) {
      setStatusMessageText('Supabase is not available right now.')
      setStatusTone('error')
      setIsSubmitting(false)
      return
    }

    const sessionError = await restoreResetSession(
      client,
      hasResetTokens ? { accessToken, refreshToken } : null,
    )
    if (sessionError) {
      logger.error(
        '[ResetPassword] Could not restore Supabase session',
        sessionError,
      )
      void recordWelcomeJourneyActivity(
        'welcome_journey_error',
        { step: 'reset_password', outcome: 'session_restore_failed', source },
        null,
        null,
      )
      fail(
        'The password reset link could not be used. Please request a new one or sign in again.',
        true,
      )
      return
    }

    const { error: updateError } = await client.auth.updateUser({ password })
    setIsSubmitting(false)

    if (updateError) {
      logger.error('[ResetPassword] Password update failed', updateError)
      void recordWelcomeJourneyActivity(
        'welcome_journey_password_reset',
        { step: 'reset_password', outcome: 'failed', source },
        null,
      )
      setStatusMessageText(updateError.message)
      setStatusTone('error')
      setPassword('')
      setConfirmPassword('')
      return
    }

    await finishPasswordReset(client, source)
  }

  return (
    <div className={`${appTokens.pageShell} flex items-start justify-center`}>
      <PageCard
        as="section"
        className="w-full max-w-xl self-start"
        padding="spacious"
      >
        <div className="flex items-start gap-3">
          <DecorativeIcon icon="lock" />
          <div className="flex flex-col gap-2">
            <Heading1 as="h1">Set a new password</Heading1>
            <p className="text-sm text-slate-600">
              Choose a new password for your account.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
          <StatusMessageNotification
            message={statusMessageText}
            tone={statusTone}
          />
          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            <span>New password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => {
                const v = event.target.value
                setPassword(v)

                // Clear any existing status message when the user starts typing
                if (statusMessageText) {
                  setStatusMessageText('')
                  setStatusTone('default')
                }

                setPasswordRules({
                  length: v.length >= 8,
                  lower: /[a-z]/.test(v),
                  upper: /[A-Z]/.test(v),
                  number: /\d/.test(v),
                  special: /[^A-Za-z\d]/.test(v),
                })
              }}
              required
              autoComplete="new-password"
              name="new-password"
              className={`${appTokens.input} w-full`}
              placeholder="Enter a new password"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            <span>Confirm password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)

                // Clear any existing status message when the user starts typing
                if (statusMessageText) {
                  setStatusMessageText('')
                  setStatusTone('default')
                }
              }}
              required
              autoComplete="new-password"
              name="confirm-new-password"
              className={`${appTokens.input} w-full`}
              placeholder="Confirm your new password"
            />
          </label>

          <div className="mt-2 text-sm text-slate-600">
            <p className="mb-2">Password must contain:</p>
            <ul className="flex flex-col gap-1">
              <li className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    passwordRules.length
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                  aria-hidden
                >
                  {passwordRules.length ? ( // Use DecorativeIcon for checkmark
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                  ) : (
                    // Use DecorativeIcon for circle
                    <DecorativeIcon icon="circle" className="h-3 w-3" />
                  )}
                </span>
                <span>At least 8 characters</span>
              </li>

              <li className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    passwordRules.lower
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                  aria-hidden
                >
                  {passwordRules.lower ? ( // Use DecorativeIcon for checkmark
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                  ) : (
                    // Use DecorativeIcon for circle
                    <DecorativeIcon icon="circle" className="h-3 w-3" />
                  )}
                </span>
                <span>Lowercase letter</span>
              </li>

              <li className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    passwordRules.upper
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                  aria-hidden
                >
                  {passwordRules.upper ? ( // Use DecorativeIcon for checkmark
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                  ) : (
                    // Use DecorativeIcon for circle
                    <DecorativeIcon icon="circle" className="h-3 w-3" />
                  )}
                </span>
                <span>Uppercase letter</span>
              </li>

              <li className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    passwordRules.number
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                  aria-hidden
                >
                  {passwordRules.number ? ( // Use DecorativeIcon for checkmark
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                  ) : (
                    // Use DecorativeIcon for circle
                    <DecorativeIcon icon="circle" className="h-3 w-3" />
                  )}
                </span>
                <span>A number</span>
              </li>

              <li className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    passwordRules.special
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                  aria-hidden
                >
                  {passwordRules.special ? ( // Use DecorativeIcon for checkmark
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                  ) : (
                    // Use DecorativeIcon for circle
                    <DecorativeIcon icon="circle" className="h-3 w-3" />
                  )}
                </span>
                <span>Special character (e.g. !@#$%)</span>
              </li>
            </ul>
          </div>

          <Button
            tone="emerald"
            disabled={isSubmitting}
            className="self-start w-full sm:w-auto text-sm font-semibold shadow-sm"
          >
            {isSubmitting ? 'Updating password…' : 'Update password'}
          </Button>
        </form>

        {statusMessageText ? (
          <div
            className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
              statusTone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {statusMessageText}
          </div>
        ) : null}
      </PageCard>
    </div>
  )
}
