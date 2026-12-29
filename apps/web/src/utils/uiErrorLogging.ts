import { logger } from '@gym-pilot/shared'

/** A message for a thrown value that is not an Error, such as a Supabase error object. */
function describeError(error: unknown): string {
  if (typeof error === 'string' && error) {
    return error
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }
  return 'Unknown error'
}

/** Logs an error caught in the UI, with its name and message. */
export function reportUiError(
  message: string,
  error: unknown,
  details?: Record<string, unknown>,
) {
  const normalizedError =
    error instanceof Error ? error : new Error(describeError(error))

  logger.error(`[UI] ${message}`, {
    errorMessage: normalizedError.message,
    errorName: normalizedError.name,
    ...details,
  })
}
