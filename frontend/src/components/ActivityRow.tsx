import type { ActivityLogItem } from '@/types'
import { Avatar } from '@/components/Avatar'
import { Badge } from '@/components/ui/misc'
import { describeOutcome, isTestRun, timeAgo } from '@/lib/format'

export function ActivityRow({ item }: { item: ActivityLogItem }) {
  const outcome = describeOutcome(item)
  return (
    <li className="flex items-start gap-3 py-3">
      <Avatar name={item.commenter_username} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium">@{item.commenter_username || 'someone'}</span>
          <span className="text-xs text-muted-foreground">{timeAgo(item.timestamp)}</span>
          {isTestRun(item) && <Badge>Test</Badge>}
        </div>
        <p className="truncate text-sm text-muted-foreground">“{item.comment_text}”</p>
        {item.error_summary && <p className="mt-1 text-xs text-destructive">{item.error_summary}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge tone={outcome.tone}>{outcome.label}</Badge>
        {item.automation_name && <span className="hidden text-xs text-muted-foreground sm:block">{item.automation_name}</span>}
      </div>
    </li>
  )
}
