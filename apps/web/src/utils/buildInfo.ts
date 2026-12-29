import webPackageJson from '../../package.json'
import { formatDateTimeForDisplay } from '../dateTimeFormatter'

/** Version and build details of the running app. */
export type BuildMetadata = {
  appVersion: string
  buildDate: string
  buildTime: string
  buildTimestamp: string
  commitSha: string
  branch: string
}

/** The trimmed value, or undefined when it is blank. */
function readEnvValue(value: string | undefined) {
  return value?.trim() || undefined
}

/** Formats the build date and time, which are in UTC, for display. */
function formatFriendlyTimestamp(buildDate: string, buildTime: string): string {
  if (buildDate === 'Unknown' || buildTime === 'Unknown') {
    return 'Unknown'
  }

  const trimmedTime = buildTime.replace(/ UTC$/, '')
  const dateValue = new Date(`${buildDate}T${trimmedTime}Z`)

  return formatDateTimeForDisplay(dateValue, { includeYear: true })
}

/**
 * Reads the build details from the environment. Missing ones are "Unknown", and
 * the version falls back to package.json.
 */
export function getBuildMetadata(
  env: Record<string, string | undefined> = import.meta.env,
): BuildMetadata {
  const appVersion =
    readEnvValue(env.VITE_APP_VERSION) || webPackageJson.version || '0.0.0'
  const buildDate = readEnvValue(env.VITE_BUILD_DATE) || 'Unknown'
  const buildTime = readEnvValue(env.VITE_BUILD_TIME) || 'Unknown'
  const commitSha = readEnvValue(env.VITE_GIT_COMMIT_SHA) || 'Unknown'
  const branch = readEnvValue(env.VITE_GIT_BRANCH) || 'Unknown'

  return {
    appVersion,
    buildDate,
    buildTime,
    buildTimestamp: formatFriendlyTimestamp(buildDate, buildTime),
    commitSha,
    branch,
  }
}
