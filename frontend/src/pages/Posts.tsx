import { useState } from 'react'
import { Link } from 'react-router'
import { MessageCircle, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useAccount, useMedia, useSyncMedia } from '@/lib/queries'
import { formatNumber } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge, PageHeader, Skeleton } from '@/components/ui/misc'
import { PostThumb } from '@/components/PostThumb'
import { ConnectInstagramButton } from '@/components/ConnectInstagram'
import { cn } from '@/lib/utils'

const FILTERS = [
  { id: 'all', label: 'All posts' },
  { id: 'automated', label: 'Automated' },
  { id: 'open', label: 'Not automated' },
] as const

export function PostsPage() {
  const account = useAccount()
  const media = useMedia(!!account.data)
  const sync = useSyncMedia()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all')

  const refresh = () =>
    sync.mutate(undefined, {
      onSuccess: (items) => toast.success(`Updated ${items.length} posts from Instagram.`),
      onError: (e) => toast.error(e.message),
    })

  if (account.isSuccess && !account.data) {
    return (
      <>
        <PageHeader title="Posts" />
        <div className="rounded-card border bg-card p-8 text-center">
          <p className="font-medium">Connect Instagram to see your posts here.</p>
          <div className="mt-4 flex justify-center"><ConnectInstagramButton /></div>
        </div>
      </>
    )
  }

  const posts = (media.data ?? []).filter((p) =>
    filter === 'all' ? true : filter === 'automated' ? p.automation_status !== 'NONE' : p.automation_status === 'NONE',
  )

  return (
    <>
      <PageHeader
        title="Posts"
        description="Pick a Reel or post to choose the keyword people comment and the DM they get back."
        actions={
          <Button variant="outline" onClick={refresh} disabled={sync.isPending}>
            <RefreshCw className={cn(sync.isPending && 'animate-spin')} />
            {sync.isPending ? 'Refreshing…' : 'Refresh posts'}
          </Button>
        }
      />

      <div role="tablist" aria-label="Filter posts" className="mb-5 inline-flex rounded-control border bg-card p-0.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              'rounded-[6px] px-3 py-1.5 text-sm font-medium text-muted-foreground',
              filter === f.id && 'bg-muted text-foreground',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {media.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}
        </div>
      ) : posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {filter === 'automated' ? 'None of your posts are automated yet. Pick one from All posts.' : 'No posts here. Try Refresh posts.'}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {posts.map((post) => (
            <li key={post.media_id}>
              <Link
                to={post.automation_id ? `/automations/${post.automation_id}` : `/automations/new?post=${post.media_id}`}
                className="group block"
              >
                <div className="relative overflow-hidden rounded-card border">
                  <PostThumb post={post} className="aspect-[3/4] w-full transition-transform group-hover:scale-[1.02]" />
                  {post.automation_status !== 'NONE' && (
                    <Badge tone={post.automation_status === 'ACTIVE' ? 'live' : 'paused'} className="absolute left-2 top-2 bg-card shadow-sm">
                      {post.automation_status === 'ACTIVE' ? 'Automated' : 'Paused'}
                    </Badge>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-sm">{post.caption || 'No caption'}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  {formatNumber(post.comments_count)} comments
                  <span className="sr-only">. {post.automation_id ? 'Edit automation' : 'Automate this post'}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
