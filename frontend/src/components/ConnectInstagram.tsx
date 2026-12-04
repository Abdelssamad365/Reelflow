import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/services/api'
import { Button } from '@/components/ui/button'
import { InstagramIcon } from '@/components/InstagramIcon'

/** Starts Instagram Business Login; Instagram sends the user back here when done. */
export function ConnectInstagramButton({ label = 'Connect Instagram', size }: { label?: string; size?: 'sm' | 'lg' }) {
  const [busy, setBusy] = useState(false)
  const connect = async () => {
    setBusy(true)
    try {
      const { configured, oauth_url } = await api.getOAuthUrl()
      if (!configured || !oauth_url) throw new Error("Instagram login isn't configured on the server yet.")
      window.location.href = oauth_url
    } catch (e: any) {
      toast.error(e.message)
      setBusy(false)
    }
  }
  return (
    <Button onClick={connect} disabled={busy} size={size}>
      <InstagramIcon size={16} />
      {busy ? 'Opening Instagram…' : label}
    </Button>
  )
}
