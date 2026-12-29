import { logger, resetSupabasePassword } from '@gym-pilot/shared'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { PageCard } from '../components/PageCard'
import { getToneClass } from '../components/toneClasses'
import { Heading1 } from '../components/Typography'
import { Button } from '../components/ui/Button'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import { appTokens } from '../constants/tokens'
import { resolvePostLoginRedirectPath } from '../features/auth/domain/authUtils'
import { resolveLoginFailureMessage } from '../features/auth/domain/loginErrorMessages'
import {
  persistRememberEmailPreference,
  persistRememberedEmail,
  readStoredRememberedEmail,
} from '../features/auth/domain/loginPreferences' // All functions from here are used
import { parseEmailFromSearchParams } from '../features/auth/domain/loginParamsUtils'
import { recordWelcomeJourneyActivity } from '../features/auth/domain/welcomeJourneyLogging'

/** Sign-in page. Also handles the return from an auth email link. */
export function LoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login } = useAuth()
  const [searchParams] = useSearchParams()

  const passwordRef = useRef<HTMLInputElement>(null)

  const [email, setEmail] = useState(() => readStoredRememberedEmail())
  const [password, setPassword] = useState('')

  const [authMessage, setAuthMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [authMessageTone, setAuthMessageTone] = useState<'default' | 'error'>(
    'default',
  )
  const [isResetting, setIsResetting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)

  const emailParam = useMemo(() => {
    return parseEmailFromSearchParams(searchParams)
  }, [searchParams])

  useEffect(() => {
    if (emailParam) {
      setEmail(emailParam)
      persistRememberedEmail(emailParam, true)
    }
  }, [emailParam])

  useEffect(() => {
    persistRememberEmailPreference(true)
    persistRememberedEmail(email, true)
  }, [email])

  useEffect(() => {
    const expiredNotice = globalThis.sessionStorage.getItem(
      'gym-pilot-auth-expired',
    )

    if (expiredNotice) {
      setAuthMessageTone('error')
      setAuthMessage(expiredNotice)
      globalThis.sessionStorage.removeItem('gym-pilot-auth-expired')
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.getModifierState?.('CapsLock')) {
        setCapsLockOn(true)
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      setCapsLockOn(Boolean(event.getModifierState?.('CapsLock')))
    }

    globalThis.addEventListener('keydown', handleKeyDown)
    globalThis.addEventListener('keyup', handleKeyUp)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
      globalThis.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  const from = useMemo(() => {
    const state = location.state as {
      from?: { pathname?: string }
    } | null

    return state?.from?.pathname || '/'
  }, [location.state])

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsLoading(true)
    setAuthMessage('')
    setAuthMessageTone('default')

    try {
      const success = await login(email, password)

      if (success) {
        const nextPath = resolvePostLoginRedirectPath(from)
        void navigate(nextPath, {
          replace: true,
          state: { from: location.state },
        })
      }
    } catch (error: unknown) {
      logger.error('[Login] Login failed', error)
      void recordWelcomeJourneyActivity(
        'welcome_journey_error',
        {
          step: 'login',
          outcome: 'login_failed',
          returnTo: from,
        },
        null,
        email.trim() || null,
      )
      setAuthMessageTone('error')
      setAuthMessage(resolveLoginFailureMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setAuthMessageTone('default')
      setAuthMessage('Enter your email address to receive a reset link.')

      return
    }

    setIsResetting(true)
    setAuthMessage('')
    setAuthMessageTone('default')

    const response = await resetSupabasePassword(email.trim())

    setIsResetting(false)

    if (response.error) {
      logger.error('[Login] Password reset failed', response.error)
      void recordWelcomeJourneyActivity(
        'welcome_journey_error',
        {
          step: 'login',
          outcome: 'reset_email_failed',
          returnTo: from,
        },
        null,
        email.trim() || null,
      )

      setAuthMessageTone('error')
      setAuthMessage(
        `Could not send the reset email: ${response.error.message}`,
      )

      return
    }

    void recordWelcomeJourneyActivity(
      'welcome_journey_password_reset',
      {
        step: 'login',
        outcome: 'reset_email_requested',
        returnTo: from,
      },
      null,
      email.trim() || null,
    )

    setAuthMessageTone('default')
    setAuthMessage(
      'A password reset email has been sent. Check your inbox and follow the link to set a new password.',
    )
  }

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      setAuthMessageTone('default')
      setAuthMessage(
        'Enter your email address to receive a confirmation or reset link.',
      )
      return
    }

    setIsResetting(true)
    setAuthMessage('')
    setAuthMessageTone('default')

    // As a safe client-side fallback we send a password-reset email which
    // lets the user regain access even if they missed the original confirmation.
    const response = await resetSupabasePassword(email.trim())

    setIsResetting(false)

    if (response.error) {
      logger.error('[Login] Resend confirmation failed', response.error)
      void recordWelcomeJourneyActivity(
        'welcome_journey_error',
        {
          step: 'login',
          outcome: 'confirmation_email_failed',
          returnTo: from,
        },
        null,
        email.trim() || null,
      )
      setAuthMessageTone('error')
      setAuthMessage(
        `Could not send a confirmation/reset email: ${response.error.message}`,
      )
      return
    }

    void recordWelcomeJourneyActivity(
      'welcome_journey_password_reset',
      {
        step: 'login',
        outcome: 'confirmation_email_requested',
        returnTo: from,
      },
      null,
      email.trim() || null,
    )

    setAuthMessageTone('default')
    setAuthMessage(
      'An email has been sent. Check your inbox for a link to confirm or reset your account.',
    )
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
            <Heading1 as="h1">Welcome to Gym-Pilot</Heading1>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-8 flex flex-col gap-4"
          autoComplete="on"
          method="post"
          action="/login"
          data-form-type="login"
        >
          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            <span>Email address</span>

            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              required
              className={`${appTokens.input} w-full`}
              placeholder="you@example.com"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            <span>Password</span>

            <div className="relative">
              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                className={`${appTokens.input} w-full pr-24`}
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-slate-600 transition hover:text-slate-900"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {capsLockOn ? (
              <span className="text-xs font-medium text-amber-700">
                Caps Lock is on
              </span>
            ) : null}
          </label>
          {authMessage ? (
            <div
              className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
                authMessageTone === 'error' // Removed loginError from this line
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {authMessage}
            </div>
          ) : null}

          <button
            type="submit"
            className={getToneClass(
              'emerald',
              'w-full sm:w-auto px-3 py-2 text-sm',
            )}
            disabled={isLoading}
          >
            {isLoading ? 'Logging in…' : 'Login'}
          </button>

          <button
            type="button"
            onClick={handleForgotPassword}
            disabled={isResetting}
            className="text-left text-sm font-medium text-blue-700 transition hover:text-blue-800 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {isResetting ? 'Sending reset email…' : 'Forgot password?'}
          </button>
          {authMessageTone === 'error' &&
          authMessage.toLowerCase().includes('confirm') ? (
            <Button
              onClick={handleResendConfirmation}
              disabled={isResetting}
              className="w-full sm:w-auto px-3 py-2 text-sm"
            >
              {isResetting ? 'Sending…' : 'Resend confirmation / reset'}
            </Button>
          ) : null}
        </form>
      </PageCard>
    </div>
  )
}
