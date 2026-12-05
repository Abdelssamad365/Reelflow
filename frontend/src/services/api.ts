import {
  InstagramAccount,
  MediaItem,
  Automation,
  OverviewMetrics,
  ActivityLogsResponse,
  WebhookStatus,
  Me,
  Contact,
  AutomationStats,
  WorkspaceSettings
} from '../types';
import { getAccessToken } from './auth';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const WORKSPACE_STORAGE_KEY = 'reelflow_workspace_id';

export function getActiveWorkspaceId(): string {
  return localStorage.getItem(WORKSPACE_STORAGE_KEY) || '';
}

export function setActiveWorkspaceId(id: string): void {
  if (id) localStorage.setItem(WORKSPACE_STORAGE_KEY, id);
  else localStorage.removeItem(WORKSPACE_STORAGE_KEY);
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  const workspaceId = getActiveWorkspaceId();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(workspaceId ? { 'X-Workspace-Id': workspaceId } : {}),
  };
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(await authHeaders()),
    ...((options?.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errorMsg = `HTTP Error ${res.status}`;
    try {
      const errData = await res.json();
      if (errData.detail) {
        errorMsg = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
      }
    } catch {
      // ignore
    }
    throw Object.assign(new Error(errorMsg), { status: res.status });
  }

  return res.json();
}

export const api = {
  // User & Workspaces
  getMe: () => fetchJson<Me>('/me'),
  getWorkspace: () => fetchJson<WorkspaceSettings>('/workspace'),
  updateWorkspace: (data: Partial<Pick<WorkspaceSettings, 'name' | 'webhook_url'>>) =>
    fetchJson<WorkspaceSettings>('/workspace', { method: 'PATCH', body: JSON.stringify(data) }),

  // Contacts
  listContacts: (params: { search?: string; with_email?: boolean } = {}) => {
    const query = new URLSearchParams({ limit: '200' });
    if (params.search) query.append('search', params.search);
    if (params.with_email) query.append('with_email', 'true');
    return fetchJson<{ total: number; items: Contact[] }>(`/contacts?${query}`);
  },
  /** Downloads the CSV with the user's auth (a plain link can't send the token). */
  exportContacts: async (withEmail: boolean) => {
    const res = await fetch(`${API_BASE}/contacts/export${withEmail ? '?with_email=true' : ''}`, { headers: await authHeaders() });
    if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement('a'), { href: url, download: 'reelflow-contacts.csv' });
    a.click();
    URL.revokeObjectURL(url);
  },
  getAutomationStats: () => fetchJson<Record<string, AutomationStats>>('/analytics/automations'),

  // Webhooks Status & Test
  getWebhookStatus: () => fetchJson<WebhookStatus>('/webhooks/status'),
  testWebhookVerification: () =>
    fetchJson<{ success: boolean; verified_challenge: string; status_code: number; message: string }>(
      '/webhooks/test-verify',
      { method: 'POST' }
    ),

  // Auth & Account
  getAccountStatus: () => fetchJson<InstagramAccount>('/auth/status'),
  getOAuthUrl: () => fetchJson<{ configured: boolean; oauth_url: string | null }>('/auth/oauth-url'),
  connectAccount: (data: {
    access_token?: string;
    username?: string;
    instagram_user_id?: string;
  }) =>
    fetchJson<InstagramAccount>('/auth/connect', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  disconnectAccount: () =>
    fetchJson<{ success: boolean; message: string }>('/auth/disconnect', {
      method: 'POST',
    }),

  // Media
  listMedia: (params?: { media_type?: string; status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.media_type) query.append('media_type', params.media_type);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    const qs = query.toString();
    return fetchJson<MediaItem[]>(`/media${qs ? `?${qs}` : ''}`);
  },
  syncMedia: () =>
    fetchJson<MediaItem[]>('/media/sync', {
      method: 'POST',
    }),
  getMediaDetail: (mediaId: string) => fetchJson<MediaItem>(`/media/${mediaId}`),

  // Automations
  listAutomations: (params?: { media_id?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.media_id) query.append('media_id', params.media_id);
    if (params?.status) query.append('status', params.status);
    const qs = query.toString();
    return fetchJson<Automation[]>(`/automations${qs ? `?${qs}` : ''}`);
  },
  getAutomation: (id: string) => fetchJson<Automation>(`/automations/${id}`),
  createAutomation: (payload: Partial<Automation>) =>
    fetchJson<Automation>('/automations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAutomation: (id: string, payload: Partial<Automation>) =>
    fetchJson<Automation>(`/automations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleAutomation: (id: string) =>
    fetchJson<Automation>(`/automations/${id}/toggle`, {
      method: 'POST',
    }),
  deleteAutomation: (id: string) =>
    fetchJson<{ success: boolean; message: string }>(`/automations/${id}`, {
      method: 'DELETE',
    }),

  // Analytics & Logs
  getOverviewMetrics: () => fetchJson<OverviewMetrics>('/analytics/overview'),
  getActivityLogs: (params?: { media_id?: string; status?: string; search?: string; limit?: number; offset?: number }) => {
    const query = new URLSearchParams();
    if (params?.media_id) query.append('media_id', params.media_id);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const qs = query.toString();
    return fetchJson<ActivityLogsResponse>(`/analytics/activity${qs ? `?${qs}` : ''}`);
  },

  // Local Simulator
  simulateComment: (payload: {
    media_id: string;
    comment_text: string;
    commenter_username?: string;
    commenter_id?: string;
    is_own_account?: boolean;
  }) =>
    fetchJson<{ success: boolean; simulated_comment_id: string; result: any }>('/simulator/comment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateMessage: (payload: { sender_id?: string; text?: string; story_mention?: boolean }) =>
    fetchJson<{ success: boolean; result: any }>('/simulator/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateGateTap: (executionId: string) =>
    fetchJson<{ success: boolean; result: any }>('/simulator/gate-tap', {
      method: 'POST',
      body: JSON.stringify({ execution_id: executionId }),
    }),
};
