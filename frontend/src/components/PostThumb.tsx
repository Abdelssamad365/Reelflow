import { useState } from 'react'
import type { MediaItem } from '@/types'
import { cn } from '@/lib/utils'

/** Post cover, falling back to its caption on a tinted card when the image is missing or blocked. */
export function PostThumb({ post, className }: { post?: MediaItem | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (post?.thumbnail_url && !failed) {
    return <img src={post.thumbnail_url} alt="" onError={() => setFailed(true)} className={cn('object-cover', className)} />
  }
  return (
    <div className={cn('flex items-end bg-bubble p-2 text-bubble-foreground', className)} aria-hidden="true">
      <span className="line-clamp-4 text-[11px] leading-snug">{post?.caption || 'All posts'}</span>
    </div>
  )
}
