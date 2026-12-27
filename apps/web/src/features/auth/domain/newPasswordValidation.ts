/** Why a new password was refused, and whether to clear the password field too. */
export type NewPasswordProblem = { message: string; clearPassword: boolean }

/**
 * Checks a new password and its confirmation. `rules` holds the result of each
 * strength rule shown on the form. Returns null when the password is accepted.
 */
export function validateNewPassword(
  password: string,
  confirmPassword: string,
  rules: Record<string, boolean>,
): NewPasswordProblem | null {
  if (password.length < 8) {
    return {
      message: 'Password must be at least 8 characters long.',
      clearPassword: true,
    }
  }
  if (!Object.values(rules).every(Boolean)) {
    return {
      message: 'Your password does not meet the required criteria.',
      clearPassword: false,
    }
  }
  if (password !== confirmPassword) {
    return { message: 'The passwords do not match.', clearPassword: true }
  }
  return null
}
