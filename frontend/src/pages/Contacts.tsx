import { useDeferredValue, useState } from 'react'
import { Download, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/services/api'
import { useContacts } from '@/lib/queries'
import { timeAgo } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Card, PageHeader, Skeleton } from '@/components/ui/misc'
import { Avatar } from '@/components/Avatar'

export function ContactsPage() {
  const [search, setSearch] = useState('')
  const [withEmail, setWithEmail] = useState(false)
  const [exporting, setExporting] = useState(false)
  const query = useDeferredValue(search.trim())
  const contacts = useContacts(query, withEmail)
  const items = contacts.data?.items ?? []

  const exportCsv = async () => {
    setExporting(true)
    try {
      await api.exportContacts(withEmail)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Contacts"
        description="Everyone who triggered an automation. Emails show up here when an automation asks for them."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={exporting || !contacts.data?.total}>
            <Download /> {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username or email"
            aria-label="Search contacts" className="pl-9" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={withEmail} onCheckedChange={setWithEmail} aria-label="Only people with an email" />
          Only people with an email
        </label>
      </div>

      {contacts.isLoading ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {query || withEmail ? 'Nobody matches that.' : 'No contacts yet. People appear here once they trigger an automation.'}
        </p>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Person</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Email</th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">Last automation</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Last seen</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <Avatar name={c.username} size={28} />
                      <span className="font-medium">{c.username ? `@${c.username}` : 'Unknown username'}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5">{c.email || <span className="text-muted-foreground">Not given</span>}</td>
                  <td className="hidden px-4 py-2.5 text-muted-foreground md:table-cell">{c.last_automation || 'Deleted automation'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-muted-foreground">{timeAgo(c.last_seen_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {contacts.data!.total > items.length && (
            <p className="border-t py-3 text-center text-xs text-muted-foreground">
              Showing {items.length} of {contacts.data!.total}. Export to get everyone.
            </p>
          )}
        </Card>
      )}
    </>
  )
}
