import type { ReactNode } from 'react'
import { BatteryFull, Camera, ChevronLeft, Link2, Signal, Wifi } from 'lucide-react'
import { Avatar } from '@/components/Avatar'

export interface PreviewModel {
  channel?: 'comment' | 'dm' | 'story_mention'
  username: string
  keyword: string
  emailPrompt?: string
  publicReply?: string
  gateText?: string
  dmText: string
  links: { title: string }[]
}

const FAN = 'maya.creates'
const fill = (text: string) => text.replaceAll('{name}', FAN).replaceAll('{{commenter_name}}', FAN)

/**
 * The commenter's DM thread with the creator, on a fixed-size phone (290x600, roughly an
 * iPhone's 9:19.5) so it always reads as a real device. Long threads scroll inside the screen.
 */
export function PhonePreview({ model }: { model: PreviewModel }) {
  const channel = model.channel ?? 'comment'
  return (
    <figure aria-label="Preview of what the commenter sees" className="mx-auto w-[290px]">
      <div className="relative flex h-[600px] w-[290px] flex-col overflow-hidden rounded-[2.75rem] border-[10px] border-[#1d1f25] bg-card shadow-xl ring-1 ring-black/5 dark:ring-white/10">
        {/* Dynamic island */}
        <div className="absolute left-1/2 top-2 z-10 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#1d1f25]" aria-hidden="true" />

        {/* Status bar */}
        <div className="flex h-9 shrink-0 items-center justify-between px-6 pt-1 text-[11px] font-semibold" aria-hidden="true">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <Signal className="size-3" />
            <Wifi className="size-3" />
            <BatteryFull className="size-4" />
          </span>
        </div>

        {/* Thread header: from the commenter's side, they're talking to the creator */}
        <div className="flex shrink-0 items-center gap-2 border-b px-3 pb-2">
          <ChevronLeft className="size-5" aria-hidden="true" />
          <Avatar name={model.username} size={28} />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold leading-tight">{model.username}</span>
            <span className="block text-[10px] text-muted-foreground">Business chat</span>
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
          {channel === 'comment' && (
            <div className="ml-auto w-fit max-w-[85%] text-right">
              <p className="mb-1 text-[10px] text-muted-foreground">You commented on their Reel</p>
              <Theirs>{model.keyword || 'your keyword'}</Theirs>
            </div>
          )}
          {channel === 'dm' && <Theirs>{model.keyword || 'your keyword'}</Theirs>}
          {channel === 'story_mention' && <Theirs>Mentioned you in their story</Theirs>}

          {model.gateText && (
            <>
              <Bubble>{fill(model.gateText)}</Bubble>
              <div className="ml-auto w-fit rounded-full border border-primary px-3 py-1 text-[12px] font-medium text-primary">
                I've followed! ✅
              </div>
            </>
          )}
          {model.emailPrompt !== undefined && (
            <>
              <Bubble>{fill(model.emailPrompt) || 'Your question'}</Bubble>
              <Theirs>maya@example.com</Theirs>
            </>
          )}
          <Bubble>
            {fill(model.dmText) || 'Your message'}
            {model.links.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {model.links.map((l, i) => (
                  <div key={i} className="flex items-center justify-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground">
                    <Link2 className="size-3.5" aria-hidden="true" />
                    {l.title || 'Button label'}
                  </div>
                ))}
              </div>
            )}
          </Bubble>
        </div>

        {/* Composer + home indicator */}
        <div className="shrink-0 px-3 pb-2 pt-1" aria-hidden="true">
          <div className="flex h-9 items-center gap-2 rounded-full border px-1.5">
            <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <Camera className="size-3.5" />
            </span>
            <span className="text-[12px] text-muted-foreground">Message…</span>
          </div>
          <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-foreground/80" />
        </div>
      </div>

      {model.publicReply && (
        <figcaption className="mt-3 rounded-card border bg-card p-3 text-[12px] leading-snug">
          <span className="mb-1 block text-[11px] text-muted-foreground">Also posted under their comment</span>
          <span className="font-semibold">{model.username}</span> {fill(model.publicReply)}
        </figcaption>
      )}
      {model.gateText && (
        <p className="mt-2 text-center text-xs text-muted-foreground">The link arrives after they tap “I've followed”.</p>
      )}
    </figure>
  )
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="mr-6 w-fit max-w-full whitespace-pre-line break-words rounded-bubble rounded-bl-md bg-bubble px-3.5 py-2.5 text-[13px] leading-snug text-bubble-foreground">
      {children}
    </div>
  )
}

function Theirs({ children }: { children: ReactNode }) {
  return (
    <div className="ml-auto w-fit max-w-[85%] break-words rounded-bubble rounded-br-md bg-muted px-3.5 py-2 text-[13px] leading-snug">
      {children}
    </div>
  )
}
