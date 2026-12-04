import { useState, type ReactNode } from 'react'
import { FlaskConical } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import type { Automation } from '@/types'

const STEP_LABELS: Record<string, string> = {
  PUBLIC_REPLY: 'Replied under the comment',
  PRIVATE_DM: 'Sent the first DM',
  RESOURCE_DELIVERY: 'Sent the link',
  EMAIL_CAPTURED: 'Saved their email',
}

/** Runs the saved automation against a pretend person. Instagram is never called. */
export function TestAutomationDialog({ automation, fallbackMediaId, disabled }: { automation: Automation; fallbackMediaId?: string; disabled?: boolean }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(automation.keywords[0] || 'Love this!')
  const [reply, setReply] = useState('test@example.com')
  const [sender] = useState(() => `test_${Date.now()}`) // one pretend person per dialog, so replies match
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [steps, setSteps] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const channel = automation.channel || 'comment'
  const mediaId = automation.media_id || fallbackMediaId

  const run = async (fn: () => Promise<any>) => {
    setBusy(true)
    setError(null)
    try {
      const r = await fn()
      setResult(r)
      setSteps((prev) => [...prev, ...(r.actions_succeeded || []).filter((a: string) => !prev.includes(a))])
      qc.invalidateQueries()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const start = () => {
    setSteps([])
    run(async () => {
      const r =
        channel === 'comment'
          ? await api.simulateComment({ media_id: mediaId!, comment_text: text, commenter_username: 'test_fan', commenter_id: sender })
          : await api.simulateMessage({ sender_id: sender, text, story_mention: channel === 'story_mention' })
      return r.result
    })
  }

  const tap = () =>
    run(async () => {
      const r = await api.simulateGateTap(result.execution_id)
      if (!r.success) throw new Error(r.result.error || r.result.reason)
      const askedEmail = r.result.status === 'ASKED_EMAIL'
      return { ...result, awaiting_gate_tap: false, awaiting_email: askedEmail, actions_succeeded: askedEmail ? [] : ['RESOURCE_DELIVERY'] }
    })

  const answerEmail = () =>
    run(async () => {
      const r = (await api.simulateMessage({ sender_id: sender, text: reply })).result
      if (r.status === 'INVALID_EMAIL') return { ...result, invalidEmail: true }
      return { ...result, awaiting_email: false, invalidEmail: false, actions_succeeded: ['EMAIL_CAPTURED', 'RESOURCE_DELIVERY'] }
    })

  const matched = result && !['RULE_NOT_MET', 'NO_RULE_MATCHED'].includes(result.status)

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setResult(null); setSteps([]) } }}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled || (channel === 'comment' && !mediaId)} title={disabled ? 'Save your changes to test them' : undefined}>
          <FlaskConical /> Test
        </Button>
      </DialogTrigger>
      <DialogContent title="Test this automation" description="Runs it as a pretend person. Nothing is posted or sent on Instagram.">
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); start() }}>
          {channel !== 'story_mention' ? (
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="test-text">{channel === 'dm' ? 'Their DM' : 'Their comment'}</Label>
              <Input id="test-text" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
          ) : (
            <p className="flex-1 text-sm text-muted-foreground">A pretend person mentions you in their story.</p>
          )}
          <Button type="submit" disabled={busy || (channel !== 'story_mention' && !text.trim())}>Run test</Button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}

        {result && (
          <div role="status" className="mt-5 rounded-control bg-muted p-4 text-sm">
            {matched ? (
              <>
                <ul className="space-y-1">
                  {steps.map((a) => <li key={a}>✓ {STEP_LABELS[a] || a}</li>)}
                  {(result.errors || []).map((e: string) => <li key={e} className="text-destructive">✕ {e}</li>)}
                </ul>
                {result.awaiting_gate_tap && (
                  <NextStep label="They got your follow request. Next, they tap the button.">
                    <Button size="sm" onClick={tap} disabled={busy}>Tap “I've followed”</Button>
                  </NextStep>
                )}
                {result.awaiting_email && (
                  <NextStep label={result.invalidEmail ? "That wasn't accepted as an email. Try another reply." : 'They were asked for their email. Reply as them:'}>
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); answerEmail() }}>
                      <Input aria-label="Their reply" value={reply} onChange={(e) => setReply(e.target.value)} className="h-8" />
                      <Button size="sm" type="submit" disabled={busy || !reply.trim()}>Send reply</Button>
                    </form>
                  </NextStep>
                )}
                {!result.awaiting_gate_tap && !result.awaiting_email && steps.includes('RESOURCE_DELIVERY') && (
                  <p className="mt-3 border-t pt-3 font-medium">Done: they'd have your link now.</p>
                )}
              </>
            ) : (
              <>
                <p className="font-medium">This wouldn't get a DM.</p>
                <p className="mt-1 text-muted-foreground">{result.reason || result.message}</p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function NextStep({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}
