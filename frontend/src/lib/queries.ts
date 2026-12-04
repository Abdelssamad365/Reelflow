import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getActiveWorkspaceId } from '@/services/api'
import type { Automation } from '@/types'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true } },
})

// Every key starts with the workspace, so switching workspaces never shows another tenant's cache.
const ws = () => getActiveWorkspaceId()
export const keys = {
  me: ['me'] as const,
  account: () => [ws(), 'account'] as const,
  media: () => [ws(), 'media'] as const,
  automations: () => [ws(), 'automations'] as const,
  automation: (id: string) => [ws(), 'automations', id] as const,
  metrics: () => [ws(), 'metrics'] as const,
  activity: (search = '') => [ws(), 'activity', search] as const,
}

export const useMe = (enabled: boolean) => useQuery({ queryKey: keys.me, queryFn: api.getMe, enabled })

export const useAccount = () =>
  useQuery({
    queryKey: keys.account(),
    // 404 means "not connected yet", which is a normal state, not an error
    queryFn: () => api.getAccountStatus().catch((e) => (e.status === 404 ? null : Promise.reject(e))),
  })

export const useMedia = (enabled = true) => useQuery({ queryKey: keys.media(), queryFn: () => api.listMedia(), enabled })
export const useAutomations = () => useQuery({ queryKey: keys.automations(), queryFn: () => api.listAutomations() })
export const useAutomation = (id?: string) =>
  useQuery({ queryKey: keys.automation(id || ''), queryFn: () => api.getAutomation(id!), enabled: !!id })
export const useMetrics = () => useQuery({ queryKey: keys.metrics(), queryFn: api.getOverviewMetrics })
export const useActivity = (search = '') =>
  useQuery({ queryKey: keys.activity(search), queryFn: () => api.getActivityLogs({ limit: 100, search: search || undefined }) })

/** After any write, refetch everything in the workspace: cheap, and never stale. */
function useInvalidateWorkspace() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [ws()] })
}

export function useSaveAutomation() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Partial<Automation> }) =>
      id ? api.updateAutomation(id, data) : api.createAutomation(data),
    onSuccess: invalidate,
  })
}

export function useToggleAutomation() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: api.toggleAutomation, onSuccess: invalidate })
}

export function useDeleteAutomation() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: api.deleteAutomation, onSuccess: invalidate })
}

export function useSyncMedia() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: api.syncMedia, onSuccess: invalidate })
}

export function useDisconnect() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: api.disconnectAccount, onSuccess: invalidate })
}

export function useConnectWithToken() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: (token: string) => api.connectAccount({ access_token: token }), onSuccess: invalidate })
}

export const useContacts = (search = '', withEmail = false) =>
  useQuery({ queryKey: [ws(), 'contacts', search, withEmail], queryFn: () => api.listContacts({ search, with_email: withEmail }) })

export const useAutomationStats = () => useQuery({ queryKey: [ws(), 'automation-stats'], queryFn: api.getAutomationStats })

export const useWorkspaceSettings = () => useQuery({ queryKey: [ws(), 'settings'], queryFn: api.getWorkspace })

export function useUpdateWorkspace() {
  const invalidate = useInvalidateWorkspace()
  return useMutation({ mutationFn: api.updateWorkspace, onSuccess: invalidate })
}
