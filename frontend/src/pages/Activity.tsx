import { useDeferredValue, useState } from 'react'
import { Search } from 'lucide-react'
import { useActivity } from '@/lib/queries'
import { Input } from '@/components/ui/input'
import { Card, PageHeader, Skeleton } from '@/components/ui/misc'
import { ActivityRow } from '@/components/ActivityRow'

export function ActivityPage() {
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const activity = useActivity(query)
  const items = activity.data?.items ?? []

  return (
    <>
      <PageHeader title="Activity" description="Everyone who triggered an automation, and what they got." />

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by username or comment"
          aria-label="Search activity"
          className="pl-9"
        />
      </div>

      {activity.isLoading ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {query ? `No conversations match “${query}”.` : 'No conversations yet. They show up here as soon as someone comments your keyword.'}
        </p>
      ) : (
        <Card className="px-4">
          <ul className="divide-y">{items.map((item) => <ActivityRow key={item.id} item={item} />)}</ul>
          {activity.data!.total > items.length && (
            <p className="border-t py-3 text-center text-xs text-muted-foreground">
              Showing the latest {items.length} of {activity.data!.total}. Search to find older ones.
            </p>
          )}
        </Card>
      )}
    </>
  )
}
