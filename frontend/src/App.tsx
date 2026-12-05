import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router'
import { House, Clapperboard, Zap, MessagesSquare, Users, Settings } from 'lucide-react'
import { toast } from 'sonner'
import { authClient, signOut } from '@/services/auth'
import { getActiveWorkspaceId, setActiveWorkspaceId } from '@/services/api'
import { queryClient, useAccount, useMe } from '@/lib/queries'
import { AuthScreen } from '@/components/AuthScreen'
import { LoadingScreen } from '@/components/LoadingScreen'
import { Avatar } from '@/components/Avatar'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/posts', label: 'Posts', icon: Clapperboard },
  { to: '/automations', label: 'Automations', icon: Zap },
  { to: '/activity', label: 'Activity', icon: MessagesSquare },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const OAUTH_ERRORS: Record<string, string> = {
  cancelled: 'Instagram connection was cancelled.',
  access_denied: 'Instagram connection was cancelled.',
  expired: 'That connection link expired. Try connecting again.',
  forbidden: "You don't have access to that workspace.",
  exchange_failed: "Instagram didn't accept the connection. Try connecting again.",
  subscribe_failed:
    "Instagram didn't let ReelFlow receive this account's comments and messages. Connect again and approve every permission.",
  personal_account:
    'That Instagram account is personal. Switch it to a professional account in the Instagram app (Settings > Account type and tools), then connect again.',
}

function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
      {/* Two overlapping bubbles: a comment, answered by a DM */}
      <svg viewBox="0 0 28 24" className="h-5 w-6" aria-hidden="true">
        <rect x="0" y="0" width="18" height="14" rx="7" className="fill-primary" />
        <rect x="10" y="8" width="18" height="14" rx="7" className="fill-bubble stroke-background" strokeWidth="2" />
      </svg>
      ReelFlow
    </Link>
  )
}

export function AppShell() {
  // undefined = still checking; null = signed out; otherwise the signed-in user's id
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    const check = () =>
      authClient
        .getSession()
        .then(({ data }) => setUserId(data?.user?.id ?? null))
        .catch(() => setUserId(null))
        .finally(() => queryClient.clear()) // another user's (or no user's) cache must not leak through
    check()
    window.addEventListener('reelflow:auth-changed', check)
    return () => window.removeEventListener('reelflow:auth-changed', check)
  }, [])

  // Result of the Instagram OAuth redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const error = params.get('oauth_error')
    if (params.get('connected')) toast.success('Instagram connected.')
    if (params.get('warning') === 'webhooks') {
      toast.warning("Instagram isn't sending this account's comments and messages to ReelFlow yet, so automations won't run. Meta usually allows this only after App Review.", { duration: 15000 })
    }
    if (error) toast.error(OAUTH_ERRORS[error] || error)
    if (params.has('connected') || params.has('warning') || error) window.history.replaceState({}, '', window.location.pathname)
  }, [])

  if (userId === undefined) return <LoadingScreen />
  if (!userId) return <AuthScreen />
  return <SignedIn key={userId} />
}

function SignedIn() {
  const me = useMe(true)

  // Keep the last-used workspace if the user is still a member, else take the first.
  // Stored, not held in state: the API client reads it for every request.
  const stored = getActiveWorkspaceId()
  const workspace = me.data && (me.data.workspaces.find((w) => w.id === stored) || me.data.workspaces[0])
  if (workspace && workspace.id !== stored) setActiveWorkspaceId(workspace.id)

  if (me.isError) {
    // 403 = invite-only and not on the list: retrying won't help, signing out might
    const forbidden = (me.error as { status?: number }).status === 403
    return <LoadingScreen error={me.error.message} onRetry={forbidden ? undefined : () => me.refetch()} onSignOut={signOut} />
  }
  if (!workspace) return <LoadingScreen />

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <Sidebar />
      <MobileTopBar />
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>
      <MobileTabBar />
    </div>
  )
}

function AccountChip({ compact = false }: { compact?: boolean }) {
  const { data: account } = useAccount()
  return (
    <Link
      to="/settings"
      className="flex items-center gap-2.5 rounded-control p-2 text-sm hover:bg-muted"
      aria-label={account ? `Instagram account @${account.username}` : 'Connect Instagram'}
    >
      <Avatar src={account?.profile_picture_url} name={account?.username} size={compact ? 28 : 32} />
      {!compact && (
        <span className="min-w-0">
          <span className="block truncate font-medium">{account ? `@${account.username}` : 'No account yet'}</span>
          <span className="block text-xs text-muted-foreground">
            {account ? (account.connection_status === 'CONNECTED' ? 'Connected' : 'Reconnect needed') : 'Connect Instagram'}
          </span>
        </span>
      )}
    </Link>
  )
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card px-3 py-5 lg:flex">
      <div className="px-2">
        <Wordmark />
      </div>
      <nav className="mt-8 flex flex-col gap-0.5" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-control px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
                isActive && 'bg-muted text-foreground',
              )
            }
          >
            <Icon className="size-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t pt-3">
        <AccountChip />
      </div>
    </aside>
  )
}

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur lg:hidden">
      <Wordmark />
      <AccountChip compact />
    </header>
  )
}

function MobileTabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {/* Settings lives behind the avatar in the top bar */}
      {NAV.filter((n) => n.to !== '/settings').map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn('flex flex-col items-center gap-1 py-2 text-[11px] font-medium text-muted-foreground', isActive && 'text-primary')
          }
        >
          <Icon className="size-5" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
