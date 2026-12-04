import { Link } from 'react-router'
import { Check } from 'lucide-react'
import { useAccount, useActivity, useAutomations, useMetrics } from '@/lib/queries'
import { formatNumber, plural } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/misc'
import { ActivityRow } from '@/components/ActivityRow'
import { ConnectInstagramButton } from '@/components/ConnectInstagram'
import { cn } from '@/lib/utils'

export function HomePage() {
  const account = useAccount()
  const metrics = useMetrics()
  const automations = useAutomations()
  const activity = useActivity()

  if (account.isLoading) return <Skeleton className="h-64" />

  if (!account.data) {
    return (
      <section className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Connect Instagram to get started</h1>
        <p className="mx-auto mt-3 max-w-prose text-muted-foreground">
          ReelFlow needs permission to read comments on your posts and send DMs from your Business or Creator account.
          You can disconnect at any time.
        </p>
        <div className="mt-8 flex justify-center">
          <ConnectInstagramButton size="lg" />
        </div>
      </section>
    )
  }

  const m = metrics.data
  const hasAutomation = (automations.data?.length ?? 0) > 0
  const hasActivity = (activity.data?.items.length ?? 0) > 0

  const steps = [
    { done: true, title: 'Connect Instagram', body: `Connected as @${account.data.username}.` },
    {
      done: hasAutomation,
      title: 'Create your first automation',
      body: 'Pick a Reel, choose a keyword, and write the DM people get.',
      action: <Button asChild size="sm"><Link to="/posts">Pick a Reel</Link></Button>,
    },
    {
      done: hasActivity,
      title: 'See it work',
      body: 'Comment your keyword from another account, or run a test from the automation page.',
    },
  ]

  return (
    <div className="space-y-10">
      <h1 className="sr-only">Home</h1>

      {/* The funnel, told as the conversation it is: comment, DM, link */}
      <section aria-labelledby="funnel-title">
        <h2 id="funnel-title" className="text-sm font-medium text-muted-foreground">All time, not counting tests</h2>
        {m ? (
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <FunnelStep value={m.comments_matched} label={m.comments_matched === 1 ? 'comment used your keyword' : 'comments used your keyword'} note={`out of ${plural(m.comments_received, 'comment', 'comments')}`} shape="comment" />
            <FunnelStep value={m.dms_sent} label={m.dms_sent === 1 ? 'person got your DM' : 'people got your DM'} note={m.comments_matched ? `${pct(m.dms_sent, m.comments_matched)} of matches` : undefined} shape="dm" />
            <FunnelStep value={m.link_clicks} label={m.link_clicks === 1 ? 'tap on your links' : 'taps on your links'} note={m.dms_sent ? `${pct(m.link_clicks, m.dms_sent)} of DMs` : undefined} shape="link" />
          </div>
        ) : (
          <Skeleton className="mt-3 h-36" />
        )}
      </section>

      {!(hasAutomation && hasActivity) && (
        <section aria-labelledby="setup-title">
          <h2 id="setup-title" className="text-lg font-semibold">Finish setting up</h2>
          <ol className="mt-3 divide-y rounded-card border bg-card">
            {steps.map((s, i) => (
              <li key={s.title} className="flex items-center gap-4 p-4">
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold',
                    s.done && 'border-success bg-success text-white',
                  )}
                >
                  {s.done ? <Check className="size-4" aria-label="Done" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('font-medium', s.done && 'text-muted-foreground line-through')}>{s.title}</p>
                  {!s.done && <p className="text-sm text-muted-foreground">{s.body}</p>}
                </div>
                {!s.done && s.action}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="recent-title">
        <div className="flex items-baseline justify-between">
          <h2 id="recent-title" className="text-lg font-semibold">Latest conversations</h2>
          {hasActivity && <Link to="/activity" className="text-sm font-medium text-primary hover:underline">See all</Link>}
        </div>
        {hasActivity ? (
          <Card className="mt-3 px-4">
            <ul className="divide-y">{activity.data!.items.slice(0, 6).map((item) => <ActivityRow key={item.id} item={item} />)}</ul>
          </Card>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">When someone comments your keyword, you'll see the conversation here.</p>
        )}
      </section>
    </div>
  )
}

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`

function FunnelStep({ value, label, note, shape }: { value: number; label: string; note?: string; shape: 'comment' | 'dm' | 'link' }) {
  return (
    <div
      className={cn(
        'flex items-center gap-4 p-4 md:flex-col md:items-start md:justify-between md:gap-6 md:p-5',
        shape === 'comment' && 'rounded-bubble rounded-bl-md bg-card border',
        shape === 'dm' && 'rounded-bubble rounded-br-md bg-bubble text-bubble-foreground',
        shape === 'link' && 'rounded-card border-2 border-primary bg-card',
      )}
    >
      <p className="tabular min-w-[2ch] text-4xl font-bold tracking-tight md:text-5xl">{formatNumber(value)}</p>
      <div>
        <p className="font-medium">{label}</p>
        {note && <p className={cn('text-sm', shape === 'dm' ? 'opacity-75' : 'text-muted-foreground')}>{note}</p>}
      </div>
    </div>
  )
}
