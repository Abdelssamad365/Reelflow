import React, { useState } from 'react'
import { Link } from 'react-router'
import { authClient, authConfigured, notifyAuthChanged } from '@/services/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const { data, error: err } =
        mode === 'signin'
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ email, password, name: email.split('@')[0] })
      if (err) setError(err.message || (mode === 'signin' ? 'Wrong email or password.' : "Couldn't create the account."))
      else if (data?.user) notifyAuthChanged()
      else setNotice(`Check ${email} for a verification code, then sign in.`)
    } catch {
      setError("Couldn't reach the sign-in service. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* The product in one picture: a comment, answered by a DM with a link */}
      <div className="hidden flex-col justify-center gap-4 bg-card px-16 lg:flex" aria-hidden="true">
        <div className="max-w-sm space-y-3">
          <div className="w-fit rounded-bubble rounded-bl-md bg-muted px-4 py-2.5 text-[15px]">
            <span className="font-semibold">maya.creates</span> GUIDE please!
          </div>
          <div className="ml-auto w-fit rounded-bubble rounded-br-md bg-bubble px-4 py-2.5 text-[15px] text-bubble-foreground">
            Here's your free guide, Maya
            <div className="mt-2 rounded-control bg-card/70 px-3 py-1.5 text-center text-sm font-semibold">Open the guide</div>
          </div>
        </div>
        <p className="mt-8 max-w-sm text-2xl font-semibold leading-snug tracking-tight">
          Someone comments your keyword. They get your link in their DMs. Automatically.
        </p>
      </div>

      <div className="grid place-items-center p-6">
        {!authConfigured ? (
          <div className="max-w-sm">
            <h1 className="text-lg font-semibold">Sign-in isn't set up yet</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Add <code>VITE_NEON_AUTH_URL</code> (the Base URL from <code>neon neon-auth status</code>) to <code>frontend/.env</code>,
              then restart the dev server.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="w-full max-w-sm space-y-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === 'signin' ? 'Sign in to manage your automations.' : 'Set up your first automation in a couple of minutes.'}
              </p>
            </div>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {notice && <p role="status" className="text-sm text-success">{notice}</p>}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === 'signup' && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              {mode === 'signin' ? 'New to ReelFlow?' : 'Already have an account?'}{' '}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin')
                  setError(null)
                  setNotice(null)
                }}
              >
                {mode === 'signin' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
            <p className="text-center text-xs text-muted-foreground">
              By continuing you agree to the <Link to="/terms" className="underline">terms</Link> and{' '}
              <Link to="/privacy" className="underline">privacy policy</Link>.
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
