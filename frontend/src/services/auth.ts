import { createAuthClient } from '@neon/auth'

/** Neon Auth (managed Better Auth). URL from `neon neon-auth status` (Base URL). */
const url = import.meta.env.VITE_NEON_AUTH_URL as string | undefined

export const authConfigured = Boolean(url)

// Placeholder keeps the app rendering a clear setup message instead of crashing.
export const authClient = createAuthClient(url || 'http://localhost/neon-auth-not-configured')

// The API wants a JWT (15-minute lifetime). Cache it and fetch a new one shortly before expiry.
let cached: { token: string; exp: number } | null = null

export async function getAccessToken(): Promise<string | null> {
  if (cached && cached.exp - Date.now() > 60_000) return cached.token
  // The client includes Better Auth's jwtClient (`token()` hits /token), but @neon/auth 0.8's
  // types don't expose it; the SDK's own getJWTToken() reads the JWT from session.token instead.
  const client = authClient as unknown as { token?: () => Promise<{ data?: { token?: string } | null }> }
  let token = client.token ? (await client.token().catch(() => null))?.data?.token : undefined
  if (!token) token = (await authClient.getSession()).data?.session?.token
  if (!token || token.split('.').length !== 3) {
    cached = null
    return null
  }
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  cached = { token, exp: payload.exp * 1000 }
  return token
}

/** Tell the app shell the signed-in user changed (sign in, sign up, sign out). */
export function notifyAuthChanged() {
  cached = null
  window.dispatchEvent(new Event('reelflow:auth-changed'))
}

export async function signOut() {
  await authClient.signOut().catch(() => undefined) // still forget the session locally if the call fails
  notifyAuthChanged()
}
