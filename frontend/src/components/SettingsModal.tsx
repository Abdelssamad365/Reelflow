import React, { useState } from 'react';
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
  BookOpen,
  Sparkles
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { InstagramAccount } from '../types';
import { api } from '../services/api';

interface SettingsModalProps {
  account: InstagramAccount | null;
  onClose: () => void;
  onAccountUpdated: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  account,
  onClose,
  onAccountUpdated
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // Connect form state
  const [accessToken, setAccessToken] = useState('');
  const [customAppId, setCustomAppId] = useState('');
  const [customAppSecret, setCustomAppSecret] = useState('');
  const [customIgId, setCustomIgId] = useState('');
  const [customUsername, setCustomUsername] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Calculate dynamic Webhook URL based on VITE_API_BASE_URL or window location
  const rawApiBase = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:8000/api`;
  const normalizedApiBase = rawApiBase.replace(/\/$/, '');
  const webhookCallbackUrl = `${normalizedApiBase}/webhooks/meta`;
  const verifyToken = 'reelflow_verify_token_secure_123';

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

    try {
      await api.connectAccount({
        access_token: accessToken.trim(),
        instagram_user_id: customIgId.trim() || undefined,
        username: customUsername.trim() || undefined,
        app_id: customAppId.trim() || undefined,
        app_secret: customAppSecret.trim() || undefined
      });
      onAccountUpdated();
      setAccessToken('');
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

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-surface animate-fade-in"
        style={{ width: '100%', maxWidth: 660, maxHeight: '92vh', overflowY: 'auto' }}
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
              <h3 style={{ fontSize: '0.98rem', fontWeight: 600 }}>Instagram Self-Setup & Webhook Config</h3>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                Direct Token connection — No Meta Business Verification or paperwork required
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-icon" style={{ padding: 5 }}>
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Account Status / Connect Interface */}
          {account ? (
            <div
              style={{
                padding: '16px 18px',
                borderRadius: 10,
                background: 'rgba(16, 185, 129, 0.05)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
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
                    style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '2px solid #10b981' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-default)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <InstagramIcon size={20} color="#ec4899" />
                  </div>
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.95rem', color: '#ffffff' }}>@{account.username}</strong>
                    <span className="badge badge-active">
                      <span className="status-dot online" style={{ width: 5, height: 5 }} />
                      {account.connection_status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                    Instagram Account ID: <code style={{ color: '#60a5fa' }}>{account.instagram_user_id}</code>
                  </div>
                </div>
              </div>

              <button
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                className="btn-danger-ghost"
                style={{ border: '1px solid var(--status-danger-border)', padding: '6px 12px', fontSize: '0.76rem' }}
              >
                <Trash2 size={13} />
                <span>{isDisconnecting ? 'Disconnecting...' : 'Disconnect'}</span>
              </button>
            </div>
          ) : (
            <div
              style={{
                borderRadius: 10,
                background: 'rgba(255, 255, 255, 0.025)',
                border: '1px solid var(--brand-border)',
                overflow: 'hidden'
              }}
            >
              {/* Connect Header */}
              <div
                style={{
                  padding: '12px 16px',
                  background: 'linear-gradient(90deg, rgba(59, 130, 246, 0.1) 0%, rgba(236, 72, 153, 0.08) 100%)',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <InstagramIcon size={18} color="#ec4899" />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    Connect Your Instagram Account
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGuide(!showGuide)}
                  style={{
                    background: 'rgba(59, 130, 246, 0.15)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    color: '#60a5fa',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  <BookOpen size={12} />
                  <span>{showGuide ? 'Hide 2-Min Setup Guide' : 'Show 2-Min Setup Guide'}</span>
                </button>
              </div>

              <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Step-by-Step Self-Setup Guide */}
                {showGuide && (
                  <div
                    style={{
                      padding: '14px 16px',
                      borderRadius: 8,
                      background: 'rgba(15, 23, 42, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#ffffff', fontWeight: 600, fontSize: '0.8rem' }}>
                      <Sparkles size={14} color="#ec4899" />
                      <span>How to get your free Access Token (No Business Verification needed):</span>
                    </div>

                    <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, lineHeight: 1.5 }}>
                      <li>
                        Go to{' '}
                        <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontWeight: 500 }}>
                          Meta for Developers <ExternalLink size={10} style={{ display: 'inline' }} />
                        </a>{' '}
                        &rarr; Click <strong>Create App</strong> &rarr; choose <strong>Other</strong> &rarr; select <strong>Business</strong>.
                        <span style={{ color: 'var(--text-tertiary)', display: 'block', fontSize: '0.71rem' }}>
                          (Leave the app in <strong>Development Mode</strong> — it works 100% free for your own Instagram account without business papers!)
                        </span>
                      </li>
                      <li>
                        Open the{' '}
                        <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontWeight: 500 }}>
                          Meta Graph API Explorer <ExternalLink size={10} style={{ display: 'inline' }} />
                        </a>
                        , select your App, and add these permissions:
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                          <code className="mono-chip">instagram_basic</code>
                          <code className="mono-chip">instagram_manage_comments</code>
                          <code className="mono-chip">instagram_manage_messages</code>
                          <code className="mono-chip">pages_show_list</code>
                          <code className="mono-chip">pages_read_engagement</code>
                        </div>
                      </li>
                      <li>
                        Click <strong>Generate Access Token</strong>, select your Facebook Page &amp; linked Instagram Creator/Business account, and paste the token below!
                      </li>
                    </ol>
                  </div>
                )}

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

                <form onSubmit={handleConnectToken} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Key size={13} color="#60a5fa" />
                        Paste Your Meta / Instagram Access Token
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

                  {/* Collapsible Advanced inputs */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(!showAdvanced)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#60a5fa',
                        fontSize: '0.74rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: 0
                      }}
                    >
                      {showAdvanced ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      <span>Optional: Auto-Extend to 60-Day Token or Set Instagram ID Manually</span>
                    </button>

                    {showAdvanced && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: 12,
                          borderRadius: 8,
                          background: 'rgba(0, 0, 0, 0.25)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10
                        }}
                      >
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-tertiary)' }}>
                          <strong>Auto-Extend Token to 60 Days:</strong> Provide your App ID &amp; App Secret (from <em>App Settings &gt; Basic</em>) and ReelFlow will automatically upgrade your 1-hour token into a 60-day token:
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div>
                            <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Meta App ID (Optional)</label>
                            <input
                              type="text"
                              placeholder="e.g. 123456789012345"
                              value={customAppId}
                              onChange={(e) => setCustomAppId(e.target.value)}
                              className="input-text"
                              style={{ fontSize: '0.75rem', marginTop: 4 }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Meta App Secret (Optional)</label>
                            <input
                              type="password"
                              placeholder="App Secret..."
                              value={customAppSecret}
                              onChange={(e) => setCustomAppSecret(e.target.value)}
                              className="input-text"
                              style={{ fontSize: '0.75rem', marginTop: 4 }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                          <div>
                            <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Instagram User ID (Auto-detected if blank)</label>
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
                            <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Instagram Handle (Auto-detected if blank)</label>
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
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isConnecting}
                    className="btn-primary"
                    style={{
                      padding: '9px 16px',
                      justifyContent: 'center',
                      background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                      border: 'none',
                      fontWeight: 600
                    }}
                  >
                    {isConnecting ? 'Verifying & Connecting...' : 'Verify Token & Connect Instagram'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Webhook Configuration */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Globe size={15} color="#60a5fa" />
              <h4 style={{ fontSize: '0.86rem', fontWeight: 600 }}>Webhook Configuration (For Real-Time Comments)</h4>
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              In your Meta App Dashboard under <strong>Webhooks &gt; Instagram</strong>, paste this Callback URL and Verify Token, then subscribe to <code className="mono-chip">comments</code> and <code className="mono-chip">messages</code>:
            </p>

            {/* Callback URL */}
            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
                WEBHOOK CALLBACK URL
              </label>
              <div style={{ display: 'flex', gap: 8, marginTop: 5 }}>
                <input
                  type="text"
                  readOnly
                  value={webhookCallbackUrl}
                  className="input-text"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-secondary)' }}
                />
                <button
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
              <div style={{ display: 'flex', gap: 8, marginTop: 5 }}>
                <input
                  type="text"
                  readOnly
                  value={verifyToken}
                  className="input-text"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-secondary)' }}
                />
                <button
                  onClick={() => copyToClipboard(verifyToken, 'token')}
                  className="btn-secondary"
                  style={{ padding: '8px 12px' }}
                  title="Copy Verify Token"
                >
                  {copiedToken ? <Check size={14} color="var(--status-success-text)" /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>

          {/* Security & Token Vault Guarantee */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(59, 130, 246, 0.06)',
              border: '1px solid var(--brand-border)',
              display: 'flex',
              gap: 11,
              fontSize: '0.76rem',
              color: 'var(--text-secondary)'
            }}
          >
            <Shield size={18} color="#60a5fa" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong style={{ color: 'var(--text-primary)' }}>Encrypted Credential Vault:</strong> Access tokens are encrypted at rest using symmetric Fernet (AES-128-CBC + HMAC) before persisting to storage.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn-primary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
