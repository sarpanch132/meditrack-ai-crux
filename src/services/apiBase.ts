const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim()

function normalizeBase(base: string) {
  if (!base) return ''
  return base.endsWith('/') ? base.slice(0, -1) : base
}

const base = normalizeBase(configuredBase)

export function apiUrl(path: string) {
  if (!path.startsWith('/')) return `${base}/${path}`
  return `${base}${path}`
}

