import {
  InstagramAccount,
  MediaItem,
  Automation,
  OverviewMetrics,
  ActivityLogsResponse,
  WebhookStatus,
  LockStatus
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const ADMIN_PASS_STORAGE_KEY = 'reelflow_admin_password';

export function getStoredAdminPassword(): string {
  try {
    return localStorage.getItem(ADMIN_PASS_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminPassword(password: string): void {
  try {
    if (password) {
      localStorage.setItem(ADMIN_PASS_STORAGE_KEY, password);
    } else {
      localStorage.removeItem(ADMIN_PASS_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const adminPassword = getStoredAdminPassword();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(adminPassword ? { 'X-Admin-Password': adminPassword } : {}),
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
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  // Dashboard Lock & Security
  getLockStatus: () => fetchJson<LockStatus>('/auth/lock-status'),
  unlockDashboard: (password: string) =>
    fetchJson<{ unlocked: boolean; message: string }>('/auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  setDashboardPassword: (new_password: string, current_password?: string) =>
    fetchJson<{ success: boolean; password_configured: boolean; message: string }>('/auth/set-password', {
      method: 'POST',
      body: JSON.stringify({ new_password, current_password }),
    }),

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
    code?: string;
    access_token?: string;
    username?: string;
    instagram_user_id?: string;
    app_id?: string;
    app_secret?: string;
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

  simulateGateTap: (executionId: string) =>
    fetchJson<{ success: boolean; result: any }>('/simulator/gate-tap', {
      method: 'POST',
      body: JSON.stringify({ execution_id: executionId }),
    }),
};
