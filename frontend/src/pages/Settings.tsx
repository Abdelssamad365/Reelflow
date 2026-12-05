import React, { useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, ChevronRight, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { signOut as authSignOut } from '@/services/auth'
import { setActiveWorkspaceId } from '@/services/api'
import { useAccount, useConnectWithToken, useDisconnect, useMe, useUpdateWorkspace, useWorkspaceSettings } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, PageHeader, Skeleton } from '@/components/ui/misc'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Avatar } from '@/components/Avatar'
import { daysUntil } from '@/lib/format'
import { ConnectInstagramButton } from '@/components/ConnectInstagram'

export function SettingsPage() {
  const me = useMe(true)
  const account = useAccount()
  const disconnect = useDisconnect()
  const connectToken = useConnectWithToken()
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [token, setToken] = useState('')

  const daysLeft = account.data?.token_expires_at ? daysUntil(account.data.token_expires_at) : null

  const signOut = async () => {
    setActiveWorkspaceId('')
    await authSignOut()
  }

  const submitToken = (e: React.FormEvent) => {
    e.preventDefault()
    connectToken.mutate(token.trim(), {
      onSuccess: (a) => {
        setToken('')
        toast.success(`Connected as @${a.username}.`)
        if (a.webhook_warning) toast.warning(`Instagram isn't sending this account's comments and messages yet: ${a.webhook_warning}`, { duration: 15000 })
      },
      onError: (err) => toast.error(err.message),
    })
  }

  return (
    <>
      <PageHeader title="Settings" />

      <div className="max-w-2xl space-y-6">
        <section aria-labelledby="ig-title">
          <h2 id="ig-title" className="mb-3 text-lg font-semibold">Instagram account</h2>
          <Card className="p-5">
            {account.isLoading ? (
              <Skeleton className="h-12" />
            ) : account.data ? (
              <div className="flex flex-wrap items-center gap-4">
                <Avatar src={account.data.profile_picture_url} name={account.data.username} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">@{account.data.username}</p>
                  <p className="text-sm text-muted-foreground">
                    {account.data.connection_status === 'CONNECTED'
                      ? `Connected. Access renews automatically${daysLeft !== null ? `, ${daysLeft} days left on the current one` : ''}.`
                      : 'Instagram access expired. Reconnect to turn your automations back on.'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <ConnectInstagramButton label="Reconnect" size="sm" />
                  <Button variant="destructive" size="sm" onClick={() => setConfirmDisconnect(true)}>Disconnect</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">No Instagram account connected.</p>
                <ConnectInstagramButton />
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              aria-expanded={showAdvanced}
              className="mt-5 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              {showAdvanced ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              Connect with an access token instead
            </button>
            {showAdvanced && (
              <form onSubmit={submitToken} className="mt-3 flex gap-2">
                <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste access token" aria-label="Access token" />
                <Button type="submit" variant="outline" disabled={connectToken.isPending || !token.trim()}>
                  {connectToken.isPending ? 'Connecting…' : 'Connect'}
                </Button>
              </form>
            )}
          </Card>
        </section>

        <IntegrationsSection />

        <section aria-labelledby="you-title">
          <h2 id="you-title" className="mb-3 text-lg font-semibold">Your account</h2>
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-medium">{me.data?.email}</p>
              <p className="text-sm text-muted-foreground">{me.data?.workspaces[0]?.name}</p>
            </div>
            <Button variant="outline" onClick={signOut}><LogOut /> Sign out</Button>
          </Card>
          <p className="mt-4 flex gap-4 text-sm text-muted-foreground">
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/data-deletion" className="hover:text-foreground">Delete your data</Link>
          </p>
        </section>
      </div>

      <Dialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <DialogContent
          title={`Disconnect @${account.data?.username}?`}
          description="Your automations stop and their history is deleted. You can connect again later, but you'll need to set the automations up again."
        >
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDisconnect(false)}>Keep connected</Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={disconnect.isPending}
              onClick={() =>
                disconnect.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmDisconnect(false)
                    toast.success('Instagram disconnected.')
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Disconnect
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Where captured emails are sent (Zapier, Make, or the creator's own server). */
function IntegrationsSection() {
  const settings = useWorkspaceSettings()
  const update = useUpdateWorkspace()
  const [url, setUrl] = useState<string | null>(null) // null = not edited yet
  const value = url ?? settings.data?.webhook_url ?? ''

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    update.mutate({ webhook_url: value.trim() }, {
      onSuccess: (ws) => {
        setUrl(null)
        toast.success(ws.webhook_url ? 'New emails will be sent to your webhook.' : 'Webhook removed.')
      },
      onError: (err) => toast.error(err.message),
    })
  }

  return (
    <section aria-labelledby="int-title">
      <h2 id="int-title" className="mb-3 text-lg font-semibold">Send emails to other apps</h2>
      <Card className="p-5">
        <p className="max-w-prose text-sm text-muted-foreground">
          When an automation collects an email, we send it to this address. In Zapier or Make, create a webhook
          trigger (Catch Hook) and paste its URL here to add people to your newsletter or CRM.
        </p>
        <form onSubmit={save} className="mt-4 flex gap-2">
          <Input type="url" value={value} onChange={(e) => setUrl(e.target.value)} placeholder="https://hooks.zapier.com/…" aria-label="Webhook URL" />
          <Button type="submit" variant="outline" disabled={update.isPending || url === null}>
            {update.isPending ? 'Saving…' : 'Save'}
          </Button>
        </form>
      </Card>
    </section>
  )
}
