import { StrictMode, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import './index.css'
import { queryClient } from '@/lib/queries'
import { API_BASE } from '@/services/api'
import { AppShell } from '@/App'

// Start waking the backend now, in parallel with the sign-in check: on a sleeping host the
// first request can take up to a minute, and this way it isn't spent after the page loads.
fetch(API_BASE.replace(/\/api\/?$/, '') + '/health', { mode: 'no-cors' }).catch(() => undefined)

// Each page is its own download, fetched the first time it's opened.
const page = (load: () => Promise<Record<string, ComponentType>>, name: string) => async () => ({
  Component: (await load())[name],
})

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    HydrateFallback: () => null,
    children: [
      { index: true, lazy: page(() => import('@/pages/Home'), 'HomePage') },
      { path: 'posts', lazy: page(() => import('@/pages/Posts'), 'PostsPage') },
      { path: 'automations', lazy: page(() => import('@/pages/Automations'), 'AutomationsPage') },
      { path: 'automations/new', lazy: page(() => import('@/pages/AutomationEditor'), 'AutomationEditorPage') },
      { path: 'automations/:id', lazy: page(() => import('@/pages/AutomationEditor'), 'AutomationEditorPage') },
      { path: 'activity', lazy: page(() => import('@/pages/Activity'), 'ActivityPage') },
      { path: 'contacts', lazy: page(() => import('@/pages/Contacts'), 'ContactsPage') },
      { path: 'settings', lazy: page(() => import('@/pages/Settings'), 'SettingsPage') },
    ],
  },
  // Public pages (Meta App Review needs these reachable without signing in)
  { path: '/privacy', lazy: page(() => import('@/pages/Legal'), 'PrivacyPage') },
  { path: '/terms', lazy: page(() => import('@/pages/Legal'), 'TermsPage') },
  { path: '/data-deletion', lazy: page(() => import('@/pages/Legal'), 'DataDeletionPage') },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" richColors closeButton />
    </QueryClientProvider>
  </StrictMode>,
)
