import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Copy, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAccount, useAutomation, useAutomationStats, useDeleteAutomation, useMedia, useSaveAutomation } from '@/lib/queries'
import { TEMPLATES } from '@/lib/templates'
import { plural } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Card, Skeleton } from '@/components/ui/misc'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { PhonePreview } from '@/components/PhonePreview'
import { PostThumb } from '@/components/PostThumb'
import { TestAutomationDialog } from '@/components/TestAutomationDialog'
import type { Automation } from '@/types'
import { cn } from '@/lib/utils'

type Draft = Pick<
  Automation,
  | 'name' | 'status' | 'trigger_type' | 'keywords' | 'exclude_own_comments' | 'exclude_duplicate_commenters'
  | 'public_reply_enabled' | 'public_reply_templates' | 'dm_flow_enabled' | 'dm_message_text'
  | 'follower_gate_policy' | 'follower_prompt_text' | 'channel' | 'collect_email' | 'email_prompt_text'
  | 'follow_up_enabled' | 'follow_up_after_hours' | 'follow_up_text'
> & { media_id: string | null; resources: { name: string; destination_url: string; campaign_tag?: string; enabled: boolean }[] }

// Creators type {name}; the backend's template token is {{commenter_name}}.
const NAME_TOKEN = '{name}'
const toUi = (t = '') => t.replaceAll('{{commenter_name}}', NAME_TOKEN)
const toApi = (t = '') => t.replaceAll(NAME_TOKEN, '{{commenter_name}}')
const MAX_BUTTONS = 3
const DEFAULT_EMAIL_PROMPT = "What's your email? Reply here and I'll send the link right away."
const DEFAULT_FOLLOW_UP = `Just checking you got this, ${NAME_TOKEN}! Here's the link again.`

const CHANNELS = [
  { id: 'comment', label: 'Comments on a post' },
  { id: 'dm', label: 'Sends you a DM' },
  { id: 'story_mention', label: 'Mentions you in a story' },
] as const

function newDraft(mediaId: string | null, username: string): Draft {
  return {
    name: '',
    status: 'ACTIVE',
    media_id: mediaId,
    trigger_type: 'CONTAINS_ANY',
    keywords: [],
    exclude_own_comments: true,
    exclude_duplicate_commenters: true,
    public_reply_enabled: true,
    public_reply_templates: [`Sent you a DM, @${NAME_TOKEN}!`],
    dm_flow_enabled: true,
    dm_message_text: `Hey ${NAME_TOKEN}! Here's the link you asked for.`,
    follower_gate_policy: 'SKIP',
    follower_prompt_text: `Follow @${username} first, then tap the button below and I'll send your link.`,
    resources: [{ name: 'Open the link', destination_url: '', enabled: true }],
    channel: 'comment',
    collect_email: false,
    email_prompt_text: DEFAULT_EMAIL_PROMPT,
    follow_up_enabled: false,
    follow_up_after_hours: 4,
    follow_up_text: DEFAULT_FOLLOW_UP,
  }
}

function fromAutomation(a: Automation): Draft {
  return {
    name: a.name,
    status: a.status,
    media_id: a.media_id || null,
    trigger_type: a.trigger_type,
    keywords: a.keywords,
    exclude_own_comments: a.exclude_own_comments,
    exclude_duplicate_commenters: a.exclude_duplicate_commenters,
    public_reply_enabled: a.public_reply_enabled,
    public_reply_templates: a.public_reply_templates.length ? a.public_reply_templates.map(toUi) : [''],
    dm_flow_enabled: a.dm_flow_enabled,
    dm_message_text: toUi(a.dm_message_text),
    follower_gate_policy: a.follower_gate_policy,
    follower_prompt_text: toUi(a.follower_prompt_text),
    resources: a.resources.map(({ name, destination_url, campaign_tag, enabled }) => ({ name, destination_url, campaign_tag, enabled })),
    channel: a.channel || 'comment',
    collect_email: a.collect_email,
    email_prompt_text: toUi(a.email_prompt_text || DEFAULT_EMAIL_PROMPT),
    follow_up_enabled: a.follow_up_enabled,
    follow_up_after_hours: a.follow_up_after_hours || 4,
    follow_up_text: toUi(a.follow_up_text || DEFAULT_FOLLOW_UP),
  }
}

function validate(d: Draft): Record<string, string> {
  const errors: Record<string, string> = {}
  if (d.channel !== 'story_mention' && d.trigger_type !== 'ANY_COMMENT' && d.keywords.length === 0)
    errors.keywords = 'Add at least one keyword, or choose “Anything”.'
  if (d.collect_email && !d.email_prompt_text?.trim()) errors.email = 'Write the question that asks for their email.'
  if (!d.dm_message_text.trim()) errors.dm = 'Write the message people get.'
  d.resources.forEach((r, i) => {
    if (!r.name.trim()) errors[`link-name-${i}`] = 'Give the button a label.'
    if (!/^https?:\/\/\S+\.\S+/.test(r.destination_url.trim())) errors[`link-url-${i}`] = 'Enter a full link starting with https://'
  })
  if (d.follower_gate_policy !== 'SKIP' && !d.follower_prompt_text?.trim()) errors.gate = 'Write the follow request.'
  return errors
}

/** Keyed by id so moving between automations (or from new to saved) starts from fresh data. */
export function AutomationEditorPage() {
  const { id } = useParams()
  return <Editor key={id ?? 'new'} />
}

function Editor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const account = useAccount()
  const media = useMedia(!!account.data)
  const existing = useAutomation(id)
  const source = useAutomation(params.get('from') || undefined) // "Duplicate"
  const stats = useAutomationStats()
  const save = useSaveAutomation()
  const remove = useDeleteAutomation()

  const [draft, setDraft] = useState<Draft | null>(null)
  const [saved, setSaved] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Initialise once the data it depends on has loaded (during render: React re-renders right
  // away with the new state, avoiding an extra effect pass)
  if (!draft) {
    if (id && existing.data) {
      const d = fromAutomation(existing.data)
      setDraft(d)
      setSaved(JSON.stringify(d))
    } else if (!id && account.data && (!params.get('from') || source.data)) {
      let d = newDraft(params.get('post'), account.data.username)
      const template = TEMPLATES.find((t) => t.id === params.get('template'))
      if (template) d = { ...d, ...(template.patch as Partial<Draft>) }
      if (source.data) {
        // Paused, on any post: one automation per post, and the copy shouldn't fire before it's reviewed
        d = { ...fromAutomation(source.data), name: `Copy of ${source.data.name}`, media_id: null, status: 'PAUSED' }
      }
      setDraft(d)
      setSaved(template || source.data ? '' : JSON.stringify(d)) // a template or copy counts as unsaved
    }
  }

  const dirty = !!draft && JSON.stringify(draft) !== saved
  const leaving = useRef(false) // set right before our own navigation after save/delete
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const errors = useMemo(() => (draft ? validate(draft) : {}), [draft])
  const post = media.data?.find((m) => m.media_id === draft?.media_id)

  if (existing.isError) return <p className="text-sm text-destructive">This automation doesn't exist or you don't have access to it.</p>
  if (!draft || !account.data) return <Skeleton className="h-96" />

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const gated = draft.follower_gate_policy !== 'SKIP'
  const err = (key: string) => (showErrors ? errors[key] : undefined)

  const onSave = () => {
    if (Object.keys(errors).length) {
      setShowErrors(true)
      toast.error('Fix the highlighted fields to save.')
      return
    }
    const name = draft.name.trim() || defaultName(draft, post?.caption)
    const payload = {
      ...draft,
      name,
      public_reply_templates: draft.public_reply_templates.map((t) => toApi(t.trim())).filter(Boolean),
      dm_message_text: toApi(draft.dm_message_text),
      follower_prompt_text: toApi(draft.follower_prompt_text),
      email_prompt_text: toApi(draft.email_prompt_text || ''),
      follow_up_text: toApi(draft.follow_up_text || ''),
      media_id: draft.channel === 'comment' ? draft.media_id : null,
      resources: draft.resources.map((r) => ({ ...r, name: r.name.trim(), destination_url: r.destination_url.trim() })),
    }
    save.mutate(
      { id, data: payload as Partial<Automation> },
      {
        onSuccess: (a) => {
          const d = fromAutomation(a)
          setDraft(d)
          setSaved(JSON.stringify(d))
          toast.success(id ? 'Changes saved.' : `${a.name} is ${a.status === 'ACTIVE' ? 'on' : 'saved'}.`)
          if (!id) {
            leaving.current = true
            navigate(`/automations/${a.id}`, { replace: true })
          }
        },
        onError: (e) => toast.error(e.message),
      },
    )
  }

  return (
    <div className="pb-20 lg:pb-0">
      {/* Title row */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/automations" aria-label="Back to automations"><ArrowLeft /></Link>
        </Button>
        <Input
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder={defaultName(draft, post?.caption)}
          aria-label="Automation name"
          className="h-10 min-w-0 flex-1 border-transparent bg-transparent px-1 text-xl font-semibold tracking-tight hover:border-input focus:border-input sm:text-2xl"
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch aria-label="Automation on" checked={draft.status === 'ACTIVE'} onCheckedChange={(on) => set({ status: on ? 'ACTIVE' : 'PAUSED' })} />
          {draft.status === 'ACTIVE' ? 'On' : 'Off'}
        </label>
        <div className="hidden gap-2 lg:flex">
          {id && (
            <Button variant="ghost" onClick={() => navigate(`/automations/new?from=${id}`)}><Copy /> Duplicate</Button>
          )}
          {id && <TestAutomationDialog automation={existing.data!} fallbackMediaId={media.data?.[0]?.media_id} disabled={dirty} />}
          <Button onClick={onSave} disabled={save.isPending || (!!id && !dirty)}>
            {save.isPending ? 'Saving…' : id ? 'Save changes' : 'Create automation'}
          </Button>
        </div>
      </div>

      {id && stats.data?.[id] && <StatsStrip s={stats.data[id]} />}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Section title="Start when someone">
            <div role="radiogroup" aria-label="Trigger" className="grid gap-2 sm:grid-cols-3">
              {CHANNELS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={draft.channel === c.id}
                  onClick={() => set({ channel: c.id })}
                  className={cn(
                    'rounded-control border px-3 py-2 text-left text-sm font-medium hover:bg-muted',
                    draft.channel === c.id && 'border-primary bg-primary/5 text-primary',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {draft.channel === 'dm' && (
              <p className="text-sm text-muted-foreground">Replies to your stories count too: they arrive as DMs.</p>
            )}
            {draft.channel === 'story_mention' && (
              <p className="text-sm text-muted-foreground">Anyone who mentions @{account.data.username} in their story gets your DM.</p>
            )}

            {draft.channel === 'comment' && (
            <div className="flex items-center gap-3">
              <PostThumb post={post} className="h-16 w-12 shrink-0 rounded-control" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="post">On</Label>
                <select
                  id="post"
                  value={draft.media_id ?? ''}
                  onChange={(e) => set({ media_id: e.target.value || null })}
                  className="h-9 w-full rounded-control border border-input bg-card px-2 text-sm"
                >
                  <option value="">Any post (used when no post-specific automation matches)</option>
                  {media.data?.map((m) => (
                    <option key={m.media_id} value={m.media_id} disabled={!!m.automation_id && m.automation_id !== id}>
                      {(m.caption || 'Untitled post').slice(0, 70)}
                      {m.automation_id && m.automation_id !== id ? ' (already automated)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            )}

            {draft.channel !== 'story_mention' && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">{draft.channel === 'dm' ? 'Their message' : 'Their comment'}</legend>
              {[
                { v: 'CONTAINS_ANY', label: 'Includes any of these words' },
                { v: 'EXACT_KEYWORD', label: 'Is exactly one of these words' },
                { v: 'ANY_COMMENT', label: draft.channel === 'dm' ? 'Anything (every DM gets a reply)' : 'Anything (every comment gets a DM)' },
              ].map((o) => (
                <label key={o.v} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="trigger"
                    className="accent-primary"
                    checked={draft.trigger_type === o.v || (o.v === 'CONTAINS_ANY' && ['CONTAINS_ALL', 'REGEX'].includes(draft.trigger_type))}
                    onChange={() => set({ trigger_type: o.v as Draft['trigger_type'] })}
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
            )}

            {draft.channel !== 'story_mention' && draft.trigger_type !== 'ANY_COMMENT' && (
              <KeywordInput value={draft.keywords} onChange={(keywords) => set({ keywords })} error={err('keywords')} />
            )}

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Only once per person</span>
                <span className="block text-muted-foreground">If they trigger it again, don't send another DM.</span>
              </span>
              <Switch aria-label="Only once per person" checked={draft.exclude_duplicate_commenters} onCheckedChange={(v) => set({ exclude_duplicate_commenters: v })} />
            </label>
          </Section>

          {draft.channel === 'comment' && <Section
            title="Reply under their comment"
            description="A public reply tells everyone else the keyword works."
            toggle={<Switch aria-label="Reply publicly" checked={draft.public_reply_enabled} onCheckedChange={(v) => set({ public_reply_enabled: v })} />}
          >
            {draft.public_reply_enabled && (
              <div className="space-y-2">
                {draft.public_reply_templates.map((t, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={t}
                      aria-label={`Reply version ${i + 1}`}
                      onChange={(e) => set({ public_reply_templates: draft.public_reply_templates.map((x, j) => (j === i ? e.target.value : x)) })}
                    />
                    {draft.public_reply_templates.length > 1 && (
                      <Button variant="ghost" size="icon" aria-label={`Remove reply version ${i + 1}`}
                        onClick={() => set({ public_reply_templates: draft.public_reply_templates.filter((_, j) => j !== i) })}>
                        <X />
                      </Button>
                    )}
                  </div>
                ))}
                <Button variant="link" size="sm" onClick={() => set({ public_reply_templates: [...draft.public_reply_templates, ''] })}>
                  <Plus /> Add another version
                </Button>
                <p className="text-xs text-muted-foreground">
                  With several versions, each reply picks one at random so they don't all look the same.
                </p>
              </div>
            )}
          </Section>}

          <Section
            title="Ask them to follow first"
            description="They get a follow request first, and your link once they tap “I've followed”. Instagram doesn't let apps check follows, so this works on trust."
            toggle={<Switch aria-label="Ask to follow first" checked={gated} onCheckedChange={(v) => set({ follower_gate_policy: v ? 'SELF_ATTESTATION' : 'SKIP' })} />}
          >
            {gated && (
              <div className="space-y-1.5">
                <Label htmlFor="gate">Follow request</Label>
                <Textarea id="gate" value={draft.follower_prompt_text || ''} aria-invalid={!!err('gate')}
                  onChange={(e) => set({ follower_prompt_text: e.target.value })} />
                <FieldError>{err('gate')}</FieldError>
              </div>
            )}
          </Section>

          <Section
            title="Ask for their email"
            description="Before the link, they reply with their email. It's saved to Contacts, and you can send it on to Zapier or Make in Settings."
            toggle={<Switch aria-label="Ask for their email" checked={draft.collect_email} onCheckedChange={(v) => set({ collect_email: v })} />}
          >
            {draft.collect_email && (
              <div className="space-y-1.5">
                <Label htmlFor="email-q">Question</Label>
                <Textarea id="email-q" value={draft.email_prompt_text || ''} aria-invalid={!!err('email')}
                  onChange={(e) => set({ email_prompt_text: e.target.value })} />
                <FieldError>{err('email')}</FieldError>
                <p className="text-xs text-muted-foreground">People who already gave you their email skip this step.</p>
              </div>
            )}
          </Section>

          <Section title={gated || draft.collect_email ? 'Then send the link' : 'Send them a DM'}>
            <div className="space-y-1.5">
              <div className="flex items-end justify-between">
                <Label htmlFor="dm">Message</Label>
                <Button variant="link" size="sm" onClick={() => set({ dm_message_text: draft.dm_message_text + NAME_TOKEN })}>
                  Insert their name
                </Button>
              </div>
              <Textarea id="dm" value={draft.dm_message_text} aria-invalid={!!err('dm')} onChange={(e) => set({ dm_message_text: e.target.value })} />
              {err('dm') ? <FieldError>{err('dm')}</FieldError> : <p className="text-xs text-muted-foreground">{'{name}'} becomes their Instagram username.</p>}
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium">Link buttons</p>
              {draft.resources.map((r, i) => (
                <div key={i} className="grid gap-2 rounded-control border p-3 sm:grid-cols-[10rem_1fr_auto]">
                  <div>
                    <Input value={r.name} maxLength={20} placeholder="Button label" aria-label={`Button ${i + 1} label`}
                      aria-invalid={!!err(`link-name-${i}`)}
                      onChange={(e) => set({ resources: draft.resources.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                    <FieldError>{err(`link-name-${i}`)}</FieldError>
                  </div>
                  <div>
                    <Input value={r.destination_url} type="url" inputMode="url" placeholder="https://" aria-label={`Button ${i + 1} link`}
                      aria-invalid={!!err(`link-url-${i}`)}
                      onChange={(e) => set({ resources: draft.resources.map((x, j) => (j === i ? { ...x, destination_url: e.target.value } : x)) })} />
                    <FieldError>{err(`link-url-${i}`)}</FieldError>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Remove button ${i + 1}`}
                    onClick={() => set({ resources: draft.resources.filter((_, j) => j !== i) })}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
              {draft.resources.length < MAX_BUTTONS ? (
                <Button variant="outline" size="sm"
                  onClick={() => set({ resources: [...draft.resources, { name: '', destination_url: '', enabled: true }] })}>
                  <Plus /> Add a link button
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Instagram shows up to {MAX_BUTTONS} buttons per message.</p>
              )}
            </div>
          </Section>

          <Section
            title="Follow up if they don't tap the link"
            description="Sends the link once more. Instagram only allows this within 24 hours of their last message, so it goes to people who replied or tapped a button."
            toggle={<Switch aria-label="Follow up" checked={draft.follow_up_enabled} onCheckedChange={(v) => set({ follow_up_enabled: v })} />}
          >
            {draft.follow_up_enabled && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <Label htmlFor="fu-hours">After</Label>
                  <select id="fu-hours" value={draft.follow_up_after_hours}
                    onChange={(e) => set({ follow_up_after_hours: Number(e.target.value) })}
                    className="h-9 rounded-control border border-input bg-card px-2 text-sm">
                    {[1, 2, 4, 8, 12, 23].map((h) => <option key={h} value={h}>{plural(h, 'hour', 'hours')}</option>)}
                  </select>
                </div>
                <Textarea aria-label="Follow-up message" value={draft.follow_up_text || ''}
                  onChange={(e) => set({ follow_up_text: e.target.value })} />
              </div>
            )}
          </Section>

          {id && (
            <div className="pt-2">
              <Button variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete automation</Button>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-10 lg:self-start">
          <PhonePreview
            model={{
              username: account.data.username,
              channel: draft.channel,
              keyword: draft.trigger_type === 'ANY_COMMENT' ? 'Love this!' : draft.keywords[0] || '',
              emailPrompt: draft.collect_email ? draft.email_prompt_text || '' : undefined,
              publicReply: draft.channel === 'comment' && draft.public_reply_enabled ? draft.public_reply_templates.find((t) => t.trim()) : undefined,
              gateText: gated ? draft.follower_prompt_text : undefined,
              dmText: draft.dm_message_text,
              links: draft.resources.map((r) => ({ title: r.name })),
            }}
          />
        </aside>
      </div>

      {/* Phone: actions pinned above the tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-20 flex gap-2 border-t bg-card p-3 lg:hidden">
        {id && <TestAutomationDialog automation={existing.data!} fallbackMediaId={media.data?.[0]?.media_id} disabled={dirty} />}
        <Button className="flex-1" onClick={onSave} disabled={save.isPending || (!!id && !dirty)}>
          {save.isPending ? 'Saving…' : id ? 'Save changes' : 'Create automation'}
        </Button>
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent title={`Delete ${draft.name || 'this automation'}?`} description="People who comment the keyword won't get a DM anymore. Its activity history is deleted too.">
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep it</Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(id!, {
                  onSuccess: () => {
                    leaving.current = true
                    toast.success('Automation deleted.')
                    navigate('/automations')
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Delete automation
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent title="Leave without saving?" description="Your changes to this automation will be lost.">
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => blocker.reset?.()}>Keep editing</Button>
            <Button className="bg-destructive text-white hover:bg-destructive/90" onClick={() => blocker.proceed?.()}>Discard changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatsStrip({ s }: { s: { triggered: number; links_sent: number; link_taps: number; emails: number } }) {
  const items = [
    [s.triggered, 'triggered'],
    [s.links_sent, 'got the link'],
    [s.link_taps, 'link taps'],
    ...(s.emails ? [[s.emails, 'emails'] as const] : []),
  ] as const
  return (
    <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-2 rounded-card border bg-card px-5 py-3">
      {items.map(([value, label]) => (
        <div key={label} className="flex items-baseline gap-2">
          <dt className="sr-only">{label}</dt>
          <dd className="tabular text-xl font-semibold">{value}</dd>
          <span aria-hidden="true" className="text-sm text-muted-foreground">{label}</span>
        </div>
      ))}
    </dl>
  )
}

function defaultName(d: Draft, caption?: string) {
  if (d.channel === 'story_mention') return 'Story mentions'
  const word = d.trigger_type === 'ANY_COMMENT' ? (d.channel === 'dm' ? 'Every DM' : 'Every comment') : d.keywords[0]?.toUpperCase() || 'New automation'
  if (d.channel === 'dm') return `${word} by DM`
  return caption ? `${word} on “${caption.slice(0, 28).trim()}…”` : word
}

function Section({ title, description, toggle, children }: { title: string; description?: string; toggle?: ReactNode; children?: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">{description}</p>}
        </div>
        {toggle}
      </div>
      {children && <div className={cn('space-y-4', (description || toggle) && 'mt-4')}>{children}</div>}
    </Card>
  )
}

function FieldError({ children }: { children?: string }) {
  return children ? <p className="mt-1 text-xs text-destructive">{children}</p> : null
}

function KeywordInput({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const [text, setText] = useState('')
  const add = () => {
    const words = text.split(',').map((w) => w.trim()).filter((w) => w && !value.some((v) => v.toLowerCase() === w.toLowerCase()))
    if (words.length) onChange([...value, ...words])
    setText('')
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor="keywords">Keywords</Label>
      <div className={cn('flex flex-wrap gap-1.5 rounded-control border border-input bg-card p-1.5', error && 'border-destructive')}>
        {value.map((k) => (
          <span key={k} className="inline-flex items-center gap-1 rounded-full bg-bubble py-0.5 pl-2.5 pr-1 text-sm text-bubble-foreground">
            {k}
            <button type="button" aria-label={`Remove ${k}`} onClick={() => onChange(value.filter((v) => v !== k))} className="rounded-full p-0.5 hover:bg-black/10">
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id="keywords"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add()
            } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={add}
          placeholder={value.length ? 'Add another' : 'e.g. GUIDE'}
          className="min-w-24 flex-1 bg-transparent px-1.5 py-1 text-sm outline-none"
        />
      </div>
      {error ? <FieldError>{error}</FieldError> : <p className="text-xs text-muted-foreground">Press Enter after each word. Capital letters don't matter.</p>}
    </div>
  )
}
