/**
 * Adds the app's base path to a public file's path. Full URLs are unchanged.
 */
export function getAssetUrl(path: string) {
  if (!path) {
    return path
  }

  if (/^(https?:)?\/\//i.test(path)) {
    return path
  }

  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
