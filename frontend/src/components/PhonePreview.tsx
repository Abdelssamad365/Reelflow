import { Avatar } from '@/components/Avatar'
import type { ReactNode } from 'react'
import { Link2 } from 'lucide-react'

export interface PreviewModel {
  username: string
  keyword: string
  publicReply?: string
  gateText?: string
  dmText: string
  links: { title: string }[]
}

const FAN = 'maya.creates'
const fill = (text: string) => text.replaceAll('{name}', FAN).replaceAll('{{commenter_name}}', FAN)

/** What the commenter sees, updated as the creator types. */
export function PhonePreview({ model }: { model: PreviewModel }) {
  return (
    <figure aria-label="Preview of what the commenter sees" className="mx-auto w-full max-w-[300px]">
      <div className="rounded-[2.25rem] border-[6px] border-foreground/90 bg-card p-3 shadow-xl">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/15" />

        <p className="px-1 text-[11px] font-medium text-muted-foreground">Comments on your Reel</p>
        <div className="mt-2 flex gap-2 px-1">
          <Avatar name={FAN} size={24} />
          <p className="text-[13px] leading-snug">
            <span className="font-semibold">{FAN}</span> {model.keyword || 'your keyword'}
          </p>
        </div>
        {model.publicReply && (
          <div className="ml-8 mt-2 flex gap-2 px-1">
            <Avatar name={model.username} size={20} />
            <p className="text-[13px] leading-snug">
              <span className="font-semibold">{model.username}</span> {fill(model.publicReply)}
            </p>
          </div>
        )}

        <div className="my-4 border-t" />
        <p className="px-1 text-[11px] font-medium text-muted-foreground">{FAN}'s DMs</p>

        <div className="mt-2 space-y-2">
          {model.gateText && (
            <>
              <Bubble>{fill(model.gateText)}</Bubble>
              <div className="ml-auto w-fit rounded-full border border-primary px-3 py-1 text-[12px] font-medium text-primary">
                I've followed! ✅
              </div>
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
      </div>
      {model.gateText && (
        <figcaption className="mt-3 text-center text-xs text-muted-foreground">
          The link DM arrives after they tap “I've followed”.
        </figcaption>
      )}
    </figure>
  )
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="mr-6 w-fit max-w-full whitespace-pre-line rounded-bubble rounded-bl-md bg-bubble px-3.5 py-2.5 text-[13px] leading-snug text-bubble-foreground">
      {children}
    </div>
  )
}
