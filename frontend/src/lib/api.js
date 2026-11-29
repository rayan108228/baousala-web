/**
 * Small helper to talk to the Python server.
 * - sends the session cookie (credentials: 'include')
 * - adds our anti-forgery header on every request
 * - turns server errors into { code, ... } objects the pages can translate
 */
export class ApiError extends Error {
  constructor(status, detail) {
    super(detail?.code || 'generic')
    this.status = status
    this.detail = detail || { code: 'generic' }
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'baousala' },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, { code: 'network' })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = typeof data.detail === 'object' ? data.detail : { code: res.status === 502 || res.status === 504 ? 'network' : 'generic' }
    throw new ApiError(res.status, detail)
  }
  return data
}
