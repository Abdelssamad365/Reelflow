import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import type { Automation } from '@/types'

const STEP_LABELS: Record<string, string> = {
  PUBLIC_REPLY: 'Replied under the comment',
  PRIVATE_DM: 'Sent the DM',
  RESOURCE_DELIVERY: 'Sent the link',
}

/** Runs the saved automation against a pretend comment. Instagram is never called. */
export function TestAutomationDialog({ automation, fallbackMediaId, disabled }: { automation: Automation; fallbackMediaId?: string; disabled?: boolean }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [comment, setComment] = useState(automation.keywords[0] || 'Love this!')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (fn: () => Promise<any>) => {
    setBusy(true)
    setError(null)
    try {
      setResult(await fn())
      qc.invalidateQueries()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const mediaId = automation.media_id || fallbackMediaId
  const comment_ = () =>
    run(async () => (await api.simulateComment({ media_id: mediaId!, comment_text: comment, commenter_username: 'test_fan', commenter_id: `test_${Date.now()}` })).result)
  const tap = () =>
    run(async () => {
      const r = await api.simulateGateTap(result.execution_id)
      if (!r.success) throw new Error(r.result.error || r.result.reason)
      return { ...result, awaiting_gate_tap: false, actions_succeeded: [...result.actions_succeeded, 'RESOURCE_DELIVERY'] }
    })

  const matched = result && !['RULE_NOT_MET', 'NO_RULE_MATCHED'].includes(result.status)

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setResult(null) }}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled || !mediaId} title={disabled ? 'Save your changes to test them' : undefined}>
          <FlaskConical /> Test
        </Button>
      </DialogTrigger>
      <DialogContent title="Test this automation" description="Runs it against a pretend comment. Nothing is posted or sent on Instagram.">
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); comment_() }}>
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="test-comment">Comment</Label>
            <Input id="test-comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !comment.trim()}>{busy && !result ? 'Running…' : 'Run test'}</Button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}

        {result && (
          <div role="status" className="mt-5 rounded-control bg-muted p-4 text-sm">
            {matched ? (
              <>
                <p className="font-medium">It worked for this comment.</p>
                <ul className="mt-2 space-y-1">
                  {result.actions_succeeded.map((a: string) => <li key={a}>✓ {STEP_LABELS[a] || a}</li>)}
                  {(result.errors || []).map((e: string) => <li key={e} className="text-destructive">✕ {e}</li>)}
                </ul>
                {result.awaiting_gate_tap && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="text-muted-foreground">The follow request was sent. Next, they tap the button.</span>
                    <Button size="sm" onClick={tap} disabled={busy}>Tap “I've followed”</Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="font-medium">This comment wouldn't get a DM.</p>
                <p className="mt-1 text-muted-foreground">{result.reason || result.message}</p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
