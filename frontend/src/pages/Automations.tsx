import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { useAutomationStats, useAutomations, useMedia, useToggleAutomation } from '@/lib/queries'
import { NewAutomationDialog } from '@/components/NewAutomationDialog'
import { Button } from '@/components/ui/button'
import { Card, PageHeader, Skeleton } from '@/components/ui/misc'
import { Switch } from '@/components/ui/switch'
import { PostThumb } from '@/components/PostThumb'
import type { Automation } from '@/types'
import { describeTrigger, plural } from '@/lib/format'

export function AutomationsPage() {
  const automations = useAutomations()
  const media = useMedia()
  const toggle = useToggleAutomation()
  const stats = useAutomationStats()

  const postFor = (a: Automation) => media.data?.find((m) => m.media_id === a.media_id)

  return (
    <>
      <PageHeader
        title="Automations"
        description="Each automation watches one post (or all of them) and DMs people who comment your keyword."
        actions={<NewAutomationDialog />}
      />

      {automations.isLoading ? (
        <Skeleton className="h-40" />
      ) : !automations.data?.length ? (
        <Card className="p-8 text-center">
          <p className="font-medium">No automations yet</p>
          <p className="mx-auto mt-1 max-w-prose text-sm text-muted-foreground">
            Start from a Reel you've posted: choose the word people should comment and the link they'll get in their DMs.
          </p>
          <Button asChild className="mt-5"><Link to="/posts">Pick a Reel</Link></Button>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y">
            {automations.data.map((a) => {
              const live = a.status === 'ACTIVE'
              return (
                <li key={a.id} className="flex items-center gap-4 p-3 sm:p-4">
                  <PostThumb post={postFor(a)} className="h-16 w-12 shrink-0 rounded-control" />
                  <Link to={`/automations/${a.id}`} className="min-w-0 flex-1 rounded-control">
                    <p className="truncate font-medium">{a.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {a.channel === 'story_mention'
                        ? 'Story mentions'
                        : `${describeTrigger(a)}${a.channel === 'dm' ? ' in DMs' : a.media_id ? '' : ' on any post'}`}
                    </p>
                    {stats.data?.[a.id] && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {plural(stats.data[a.id].triggered, 'person', 'people')}, {plural(stats.data[a.id].link_taps, 'link tap', 'link taps')}
                      </p>
                    )}
                  </Link>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="hidden sm:inline">{live ? 'On' : 'Off'}</span>
                    <Switch
                      checked={live}
                      aria-label={`${live ? 'Turn off' : 'Turn on'} ${a.name}`}
                      onCheckedChange={() =>
                        toggle.mutate(a.id, {
                          onSuccess: (u) => toast.success(u.status === 'ACTIVE' ? `${a.name} is on.` : `${a.name} is off.`),
                          onError: (e) => toast.error(e.message),
                        })
                      }
                    />
                  </label>
                  <Link to={`/automations/${a.id}`} aria-label={`Edit ${a.name}`} className="hidden text-muted-foreground sm:block">
                    <ChevronRight className="size-5" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </>
  )
}
