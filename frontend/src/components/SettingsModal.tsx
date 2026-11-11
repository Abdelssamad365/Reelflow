import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Copy,
  Check,
  Shield,
  Globe,
  Trash2,
  Key,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2,
  Lock,
  Clock,
  Activity,
  ArrowRight,
  RefreshCw,
  Info
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { InstagramAccount, WebhookStatus, LockStatus } from '../types';
import { api, getStoredAdminPassword, setStoredAdminPassword } from '../services/api';

interface SettingsModalProps {
  account: InstagramAccount | null;
  initialStep?: 1 | 2 | 3;
  onClose: () => void;
  onAccountUpdated: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  account,
  initialStep,
  onClose,
  onAccountUpdated
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(initialStep || (account ? 3 : 1));
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // Step 1 Checklist state (persisted in localStorage)
  const [prereqPro, setPrereqPro] = useState(() => localStorage.getItem('rf_prereq_pro') === 'true');
  const [prereqPage, setPrereqPage] = useState(() => localStorage.getItem('rf_prereq_page') === 'true');
  const [prereqApp, setPrereqApp] = useState(() => localStorage.getItem('rf_prereq_app') === 'true');

  // Step 2 Connect form state
  const [accessToken, setAccessToken] = useState('');
  const [customAppId, setCustomAppId] = useState('');
  const [customAppSecret, setCustomAppSecret] = useState('');
  const [customIgId, setCustomIgId] = useState('');
  const [customUsername, setCustomUsername] = useState('');
  const [showManualOverrides, setShowManualOverrides] = useState(false);
  const [showReconnectForm, setShowReconnectForm] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connectSuccess, setConnectSuccess] = useState<string | null>(null);

  // Step 3 Webhook & Lock state
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus | null>(null);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookTestMsg, setWebhookTestMsg] = useState<string | null>(null);

  const [lockStatus, setLockStatus] = useState<LockStatus | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);

  // Calculate dynamic Webhook URL (Fixed to /webhooks/instagram)
  const rawApiBase = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:8000/api`;
  const normalizedApiBase = rawApiBase.replace(/\/$/, '');
  const webhookCallbackUrl = `${normalizedApiBase}/webhooks/instagram`;
  const verifyToken = webhookStatus?.verify_token || 'reelflow_verify_token_secure_123';

  const loadTelemetry = async () => {
    try {
      const [wh, lk] = await Promise.all([
        api.getWebhookStatus().catch(() => null),
        api.getLockStatus().catch(() => null)
      ]);
      if (wh) {
        setWebhookStatus(wh);
        if (wh.saved_app_id && !customAppId) {
          setCustomAppId(wh.saved_app_id);
        }
      }
      if (lk) setLockStatus(lk);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTelemetry();
  }, []);

  const togglePrereq = (key: 'pro' | 'page' | 'app', val: boolean) => {
    if (key === 'pro') {
      setPrereqPro(val);
      localStorage.setItem('rf_prereq_pro', String(val));
    } else if (key === 'page') {
      setPrereqPage(val);
      localStorage.setItem('rf_prereq_page', String(val));
    } else {
      setPrereqApp(val);
      localStorage.setItem('rf_prereq_app', String(val));
    }
  };

  // Compute token expiry info
  const getTokenExpiryInfo = () => {
    if (!account?.token_expires_at) {
      return { isLongLived: false, label: 'Unknown expiration', daysLeft: 0 };
    }
    const expMs = new Date(account.token_expires_at).getTime();
    const diffMs = expMs - Date.now();
    const hoursLeft = Math.max(0, Math.round(diffMs / (1000 * 3600)));
    const daysLeft = Math.floor(hoursLeft / 24);
    if (daysLeft >= 2) {
      return {
        isLongLived: true,
        label: `60-Day Token Active (${daysLeft} days left)`,
        daysLeft
      };
    }
    return {
      isLongLived: false,
      label: hoursLeft > 0 ? `Short-Lived Token (~${hoursLeft}h left)` : 'Token Expired',
      daysLeft: 0
    };
  };

  const tokenInfo = getTokenExpiryInfo();

  const copyToClipboard = (text: string, type: 'url' | 'token') => {
    navigator.clipboard.writeText(text);
    if (type === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleConnectToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken.trim()) {
      setConnectError('Please paste your Meta / Instagram Access Token.');
      return;
    }

    setIsConnecting(true);
    setConnectError(null);
    setConnectSuccess(null);

    try {
      await api.connectAccount({
        access_token: accessToken.trim(),
        instagram_user_id: customIgId.trim() || undefined,
        username: customUsername.trim() || undefined,
        app_id: customAppId.trim() || undefined,
        app_secret: customAppSecret.trim() || undefined
      });
      setAccessToken('');
      setShowReconnectForm(false);
      setConnectSuccess('Account connected! Proceed to Step 3 to verify your webhook.');
      onAccountUpdated();
      await loadTelemetry();
    } catch (err: any) {
      setConnectError(err.message || 'Failed to connect Instagram account.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your Instagram account and purge stored tokens?')) {
      return;
    }
    setIsDisconnecting(true);
    try {
      await api.disconnectAccount();
      onAccountUpdated();
    } catch (err: any) {
      alert(`Disconnect failed: ${err.message}`);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    setWebhookTestMsg(null);
    try {
      const res = await api.testWebhookVerification();
      setWebhookTestMsg(`✓ ${res.message}`);
      await loadTelemetry();
      onAccountUpdated();
    } catch (err: any) {
      setWebhookTestMsg(`✕ Test failed: ${err.message}`);
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    setSavingPassword(true);
    setPasswordMsg(null);
    try {
      const currentPass = getStoredAdminPassword();
      const res = await api.setDashboardPassword(newPassword.trim(), currentPass);
      setStoredAdminPassword(newPassword.trim());
      setPasswordMsg(`✓ ${res.message}. Your current browser stays unlocked; any new visitor or incognito window will now be prompted for this password.`);
      setNewPassword('');
      await loadTelemetry();
      onAccountUpdated();
    } catch (err: any) {
      setPasswordMsg(`✕ ${err.message}`);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRemovePassword = async () => {
    if (!confirm('Remove the admin password lock and make this dashboard link public again?')) return;
    setSavingPassword(true);
    setPasswordMsg(null);
    try {
      const currentPass = getStoredAdminPassword();
      const res = await api.setDashboardPassword('', currentPass);
      setStoredAdminPassword('');
      setPasswordMsg(`✓ ${res.message}`);
      setNewPassword('');
      await loadTelemetry();
      onAccountUpdated();
    } catch (err: any) {
      setPasswordMsg(`✕ ${err.message}`);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLockSessionNow = () => {
    setStoredAdminPassword('');
    onClose();
    onAccountUpdated();
  };

  const allPrereqsDone = prereqPro && prereqPage && prereqApp;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-surface animate-fade-in"
        style={{ width: '100%', maxWidth: 680, maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'var(--brand-subtle)',
                border: '1px solid var(--brand-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Settings size={16} color="#60a5fa" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 600 }}>Instagram Setup Wizard & Security</h3>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                3-step guided configuration for single-user Instagram automation
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-icon" style={{ padding: 5 }}>
            <X size={15} />
          </button>
        </div>

        {/* 3-Step Navigation Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: 8,
            padding: '12px 22px',
            background: 'rgba(9, 9, 11, 0.6)',
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          {[
            { num: 1 as const, title: '1. Prerequisites', done: allPrereqsDone || !!account },
            { num: 2 as const, title: '2. 60-Day Token', done: !!account && tokenInfo.isLongLived },
            { num: 3 as const, title: '3. Webhook & Lock', done: !!webhookStatus?.webhook_verified_at }
          ].map((s) => {
            const active = step === s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: active ? '1px solid #3b82f6' : '1px solid var(--border-subtle)',
                  background: active ? 'rgba(59, 130, 246, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  fontSize: '0.76rem',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <span>{s.title}</span>
                {s.done && <CheckCircle2 size={14} color="#10b981" />}
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18, overflowY: 'auto' }}>
          {/* STEP 1: PREREQUISITES & APP MODE */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 4 }}>
                  Step 1: Verify Your Instagram &amp; Meta App Setup
                </h4>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  Check off these 3 requirements before generating your token. Missing any of these will cause Meta's API to reject your connection.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: prereqPro ? 'rgba(16, 185, 129, 0.06)' : 'rgba(255, 255, 255, 0.025)',
                    border: prereqPro ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={prereqPro}
                    onChange={(e) => togglePrereq('pro', e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      1. Instagram Account is Professional (Creator or Business)
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      In the Instagram mobile app: <em>Settings &gt; Account type and tools &gt; Switch to professional account</em> (free).
                    </div>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: prereqPage ? 'rgba(16, 185, 129, 0.06)' : 'rgba(255, 255, 255, 0.025)',
                    border: prereqPage ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={prereqPage}
                    onChange={(e) => togglePrereq('page', e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      2. Instagram Account is Linked to a Facebook Page
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      On your Instagram profile: <em>Edit Profile &gt; Page &gt; Connect or create a free Facebook Page</em>.
                    </div>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: prereqApp ? 'rgba(16, 185, 129, 0.06)' : 'rgba(255, 255, 255, 0.025)',
                    border: prereqApp ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={prereqApp}
                    onChange={(e) => togglePrereq('app', e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      3. Created a Free App on Meta for Developers
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Go to{' '}
                      <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" style={{ color: '#60a5fa' }}>
                        developers.facebook.com/apps <ExternalLink size={10} style={{ display: 'inline' }} />
                      </a>{' '}
                      &rarr; <strong>Create App</strong> &rarr; <strong>Other</strong> &rarr; <strong>Business</strong>.
                    </div>
                  </div>
                </label>
              </div>

              {/* Important Note on Dev Mode vs Live Mode */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  gap: 10
                }}
              >
                <Info size={17} color="#f59e0b" style={{ flexShrink: 0, marginTop: 1 }} />
                <div style={{ lineHeight: 1.5 }}>
                  <strong style={{ color: '#fbbf24' }}>Important — Development Mode vs. Live Mode:</strong>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                    <li>
                      <strong>In Development Mode (No paperwork):</strong> Your Reels sync, and real-time comment webhooks fire when comments are posted by accounts added under your Meta App's <em>App Roles &gt; Roles</em> (Admins/Testers).
                    </li>
                    <li>
                      <strong>For Public Followers (Live Mode):</strong> To receive webhooks when any random follower comments, switch your Meta App toggle at the top of the Meta Dashboard from <em>Development</em> to <em>Live</em>.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: 60-DAY TOKEN & ACCOUNT CONNECTION */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {account && !showReconnectForm ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      padding: '16px 18px',
                      borderRadius: 10,
                      background: 'rgba(16, 185, 129, 0.06)',
                      border: '1px solid rgba(16, 185, 129, 0.28)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 12
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {account.profile_picture_url ? (
                        <img
                          src={account.profile_picture_url}
                          alt={account.username}
                          style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover', border: '2px solid #10b981' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 46,
                            height: 46,
                            borderRadius: '50%',
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-default)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <InstagramIcon size={22} color="#ec4899" />
                        </div>
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.96rem', color: '#ffffff' }}>@{account.username}</strong>
                          <span className="badge badge-active">CONNECTED</span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: tokenInfo.isLongLived ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                              color: tokenInfo.isLongLived ? '#34d399' : '#fbbf24',
                              border: tokenInfo.isLongLived ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(245, 158, 11, 0.35)'
                            }}
                          >
                            <Clock size={11} />
                            {tokenInfo.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                          Instagram Account ID: <code style={{ color: '#60a5fa' }}>{account.instagram_user_id}</code>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => setShowReconnectForm(true)}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                      >
                        <RefreshCw size={12} />
                        <span>Refresh / Upgrade Token</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDisconnect}
                        disabled={isDisconnecting}
                        className="btn-danger-ghost"
                        style={{ border: '1px solid var(--status-danger-border)', padding: '6px 12px', fontSize: '0.75rem' }}
                      >
                        <Trash2 size={13} />
                        <span>{isDisconnecting ? '...' : 'Disconnect'}</span>
                      </button>
                    </div>
                  </div>

                  {!tokenInfo.isLongLived && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: 'rgba(245, 158, 11, 0.1)',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                        fontSize: '0.76rem',
                        color: '#fde68a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12
                      }}
                    >
                      <span>
                        <strong>Warning:</strong> Your current token expires in ~1 hour. Click <strong>Refresh / Upgrade Token</strong> and include your <strong>App ID &amp; App Secret</strong> to convert it into a 60-day token!
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowReconnectForm(true)}
                        className="btn-primary"
                        style={{ whiteSpace: 'nowrap', padding: '6px 12px', fontSize: '0.75rem' }}
                      >
                        Upgrade to 60 Days
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <form id="connect-token-form" onSubmit={handleConnectToken} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: 'rgba(15, 23, 42, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.75rem',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#ffffff', marginBottom: 4 }}>
                      Generate your token in{' '}
                      <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer" style={{ color: '#60a5fa' }}>
                        Meta Graph API Explorer <ExternalLink size={10} style={{ display: 'inline' }} />
                      </a>{' '}
                      with these 5 permissions:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                      <code className="mono-chip">instagram_basic</code>
                      <code className="mono-chip">instagram_manage_comments</code>
                      <code className="mono-chip">instagram_manage_messages</code>
                      <code className="mono-chip">pages_show_list</code>
                      <code className="mono-chip">pages_read_engagement</code>
                    </div>
                  </div>

                  {connectError && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 7,
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        color: '#fca5a5',
                        fontSize: '0.76rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      <AlertCircle size={15} color="#ef4444" style={{ flexShrink: 0 }} />
                      <span>{connectError}</span>
                    </div>
                  )}

                  {connectSuccess && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 7,
                        background: 'rgba(16, 185, 129, 0.1)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        color: '#34d399',
                        fontSize: '0.76rem'
                      }}
                    >
                      {connectSuccess}
                    </div>
                  )}

                  {/* Upfront App ID & App Secret for 60-Day Upgrade */}
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 8,
                      background: 'rgba(59, 130, 246, 0.05)',
                      border: '1px solid var(--brand-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Meta App ID &amp; Secret (From <em>App Settings &gt; Basic</em>)
                      </span>
                      <span className="badge badge-brand" style={{ fontSize: '0.68rem' }}>
                        Auto-Upgrades 1h Token &rarr; 60 Days
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <label style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>Meta App ID</label>
                        <input
                          type="text"
                          placeholder="e.g. 123456789012345"
                          value={customAppId}
                          onChange={(e) => setCustomAppId(e.target.value)}
                          className="input-text"
                          style={{ fontSize: '0.76rem', marginTop: 4 }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>
                          Meta App Secret {webhookStatus?.has_saved_app_secret ? '(Saved ✓)' : ''}
                        </label>
                        <input
                          type="password"
                          placeholder={webhookStatus?.has_saved_app_secret ? '•••••••• (Saved in vault)' : 'Paste App Secret...'}
                          value={customAppSecret}
                          onChange={(e) => setCustomAppSecret(e.target.value)}
                          className="input-text"
                          style={{ fontSize: '0.76rem', marginTop: 4 }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Access Token Input */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Key size={13} color="#60a5fa" />
                        Graph API Explorer Access Token *
                      </label>
                      <a
                        href="https://developers.facebook.com/tools/explorer/"
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: '0.72rem', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                      >
                        <span>Open Graph API Explorer</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                    <input
                      type="password"
                      placeholder="EAAB..."
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      className="input-text"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                      required
                    />
                  </div>

                  {/* Manual ID Override */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowManualOverrides(!showManualOverrides)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-tertiary)',
                        fontSize: '0.73rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: 0
                      }}
                    >
                      {showManualOverrides ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      <span>Troubleshooting: Specify Instagram ID / Handle manually (if auto-detect fails)</span>
                    </button>

                    {showManualOverrides && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>
                        <div>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Instagram User ID</label>
                          <input
                            type="text"
                            placeholder="178414..."
                            value={customIgId}
                            onChange={(e) => setCustomIgId(e.target.value)}
                            className="input-text"
                            style={{ fontSize: '0.75rem', marginTop: 4 }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Instagram Handle</label>
                          <input
                            type="text"
                            placeholder="your_handle"
                            value={customUsername}
                            onChange={(e) => setCustomUsername(e.target.value)}
                            className="input-text"
                            style={{ fontSize: '0.75rem', marginTop: 4 }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* STEP 3: WEBHOOK REGISTRATION & DASHBOARD LOCK */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Webhook Section */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Globe size={15} color="#60a5fa" />
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 600 }}>Meta App Webhook Configuration</h4>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {webhookStatus?.webhook_verified_at ? (
                      <span className="badge badge-active" style={{ fontSize: '0.68rem' }}>
                        <CheckCircle2 size={11} />
                        Verified by Meta
                      </span>
                    ) : (
                      <span className="badge badge-paused" style={{ fontSize: '0.68rem' }}>
                        Awaiting Meta Verification
                      </span>
                    )}
                    {webhookStatus?.signature_verification_enabled && (
                      <span className="badge badge-brand" style={{ fontSize: '0.68rem' }}>
                        HMAC Signed ✓
                      </span>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  In your Meta App Dashboard under <strong>Webhooks &gt; Instagram</strong>, paste these exact values and subscribe to <code className="mono-chip">comments</code> and <code className="mono-chip">messages</code>:
                </p>

                {/* Callback URL */}
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
                    WEBHOOK CALLBACK URL
                  </label>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <input
                      type="text"
                      readOnly
                      value={webhookCallbackUrl}
                      className="input-text"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-primary)' }}
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(webhookCallbackUrl, 'url')}
                      className="btn-secondary"
                      style={{ padding: '8px 12px' }}
                      title="Copy Callback URL"
                    >
                      {copiedUrl ? <Check size={14} color="var(--status-success-text)" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                {/* Verify Token */}
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
                    HUB VERIFY TOKEN
                  </label>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <input
                      type="text"
                      readOnly
                      value={verifyToken}
                      className="input-text"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-primary)' }}
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(verifyToken, 'token')}
                      className="btn-secondary"
                      style={{ padding: '8px 12px' }}
                      title="Copy Verify Token"
                    >
                      {copiedToken ? <Check size={14} color="var(--status-success-text)" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                {/* Webhook Self-Test & Telemetry */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    paddingTop: 8,
                    borderTop: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Activity size={13} color="#60a5fa" />
                    <span>
                      Last event received:{' '}
                      <strong style={{ color: 'var(--text-secondary)' }}>
                        {webhookStatus?.last_webhook_received_at
                          ? new Date(webhookStatus.last_webhook_received_at).toLocaleString()
                          : 'None yet'}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestWebhook}
                    disabled={testingWebhook}
                    className="btn-outline"
                    style={{ padding: '5px 11px', fontSize: '0.73rem' }}
                  >
                    <span>{testingWebhook ? 'Testing...' : 'Test Webhook Endpoint'}</span>
                  </button>
                </div>

                {webhookTestMsg && (
                  <div style={{ fontSize: '0.74rem', color: webhookTestMsg.startsWith('✓') ? '#34d399' : '#fca5a5' }}>
                    {webhookTestMsg}
                  </div>
                )}
              </div>

              {/* Single-User Dashboard Password Lock */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  background: 'rgba(59, 130, 246, 0.04)',
                  border: '1px solid var(--brand-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Lock size={15} color="#60a5fa" />
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 600 }}>Single-User Dashboard Password Lock</h4>
                  </div>
                  {lockStatus?.password_configured ? (
                    <span className="badge badge-active" style={{ fontSize: '0.68rem' }}>
                      Password Protected ✓
                    </span>
                  ) : (
                    <span className="badge badge-paused" style={{ fontSize: '0.68rem' }}>
                      Unlocked (Public Link)
                    </span>
                  )}
                </div>

                <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  Protect your Vercel dashboard with an admin password so only you can view your Instagram account, Reels, and automation rules.
                </p>

                <form onSubmit={handleSavePassword} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="password"
                    placeholder={
                      lockStatus?.password_configured
                        ? 'Enter a new password to change it...'
                        : 'Set an admin password to lock this dashboard...'
                    }
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-text"
                    style={{ fontSize: '0.76rem' }}
                  />
                  <button
                    type="submit"
                    disabled={savingPassword || !newPassword.trim()}
                    className="btn-primary"
                    style={{ whiteSpace: 'nowrap', padding: '8px 14px', fontSize: '0.76rem' }}
                  >
                    {savingPassword ? 'Saving...' : lockStatus?.password_configured ? 'Update Password' : 'Set Password Lock'}
                  </button>
                </form>

                {lockStatus?.password_configured && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>
                      Want to test the lock screen or lock this browser session?
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        onClick={handleLockSessionNow}
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.72rem', height: 28 }}
                      >
                        <Lock size={12} />
                        <span>Lock Session Now</span>
                      </button>
                      {!lockStatus.env_managed && (
                        <button
                          type="button"
                          onClick={handleRemovePassword}
                          disabled={savingPassword}
                          className="btn-danger-ghost"
                          style={{ border: '1px solid var(--status-danger-border)', padding: '4px 10px', fontSize: '0.72rem', height: 28 }}
                        >
                          Remove Lock
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {passwordMsg && (
                  <div style={{ fontSize: '0.73rem', color: passwordMsg.startsWith('✓') ? '#34d399' : '#fca5a5' }}>
                    {passwordMsg}
                  </div>
                )}
              </div>

              {/* Security Guarantee */}
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  gap: 10,
                  fontSize: '0.73rem',
                  color: 'var(--text-tertiary)'
                }}
              >
                <Shield size={16} color="#60a5fa" style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong style={{ color: 'var(--text-secondary)' }}>Encrypted Credential Vault:</strong> Access tokens and App Secrets are encrypted at rest with Fernet (AES-128-CBC + HMAC) in Neon PostgreSQL.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2)}
                className="btn-outline"
              >
                &larr; Back
              </button>
            )}
            <span style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)' }}>
              Step {step} of 3
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {step === 1 && (
              <>
                <button type="button" onClick={onClose} className="btn-outline">
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-primary"
                >
                  <span>Next: Connect 60-Day Token</span>
                  <ArrowRight size={14} />
                </button>
              </>
            )}

            {step === 2 && (
              <>
                {account && !showReconnectForm ? (
                  <>
                    <button type="button" onClick={onClose} className="btn-outline">
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="btn-primary"
                    >
                      <span>Next: Webhook &amp; Security</span>
                      <ArrowRight size={14} />
                    </button>
                  </>
                ) : (
                  <>
                    {account && showReconnectForm && (
                      <button
                        type="button"
                        onClick={() => setShowReconnectForm(false)}
                        className="btn-outline"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="btn-outline"
                    >
                      <span>Skip to Step 3</span>
                      <ArrowRight size={13} />
                    </button>
                    <button
                      type="submit"
                      form="connect-token-form"
                      disabled={isConnecting}
                      className="btn-primary"
                      style={{
                        background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                        color: '#ffffff',
                        border: 'none'
                      }}
                    >
                      <span>{isConnecting ? 'Verifying & Upgrading...' : 'Verify & Connect Instagram'}</span>
                    </button>
                  </>
                )}
              </>
            )}

            {step === 3 && (
              <button type="button" onClick={onClose} className="btn-primary">
                <Check size={14} />
                <span>Finish Setup</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
