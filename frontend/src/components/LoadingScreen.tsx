import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

/**
 * Full-screen wait state. The backend can take up to a minute to wake on its first request,
 * so after a few seconds we say why instead of leaving people staring at a blank page.
 */
export function LoadingScreen({ error, onRetry, onSignOut }: { error?: string; onRetry?: () => void; onSignOut?: () => void }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-xs flex-col items-center text-center" role={error ? 'alert' : 'status'} aria-live="polite">
        <svg viewBox="0 0 28 24" className="h-9 w-11" aria-hidden="true">
          <rect x="0" y="0" width="18" height="14" rx="7" className="fill-primary" />
          <rect x="10" y="8" width="18" height="14" rx="7" className={error ? 'fill-bubble' : 'animate-pulse fill-bubble'} />
        </svg>
        {error ? (
          <>
            <p className="mt-5 font-medium">{onRetry ? "Couldn't reach ReelFlow." : "You can't use ReelFlow yet."}</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <div className="mt-4 flex gap-2">
              {onRetry && <Button onClick={onRetry}>Try again</Button>}
              {onSignOut && <Button variant="outline" onClick={onSignOut}>Sign out</Button>}
            </div>
          </>
        ) : (
          <>
            <p className="mt-5 font-medium">Loading ReelFlow…</p>
            <p className={`mt-1 text-sm text-muted-foreground transition-opacity ${slow ? 'opacity-100' : 'opacity-0'}`}>
              Waking up the server. The first visit after a quiet spell can take up to a minute.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
