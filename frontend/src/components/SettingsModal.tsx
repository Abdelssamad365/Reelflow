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
  AlertCircle,
  Sparkles,
  Sliders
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
  const [activeSection, setActiveSection] = useState<'account' | 'webhooks'>('account');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // Connect form state
  const [accessToken, setAccessToken] = useState('');
  const [customAppId, setCustomAppId] = useState('');
  const [customAppSecret, setCustomAppSecret] = useState('');
  const [customIgId, setCustomIgId] = useState('');
  const [customUsername, setCustomUsername] = useState('');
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
        style={{ width: '100%', maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'var(--brand-subtle)',
                border: '1px solid var(--brand-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Settings size={16} color="#60a5fa" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700 }}>Meta Integration & Workspace Settings</h3>
              <p style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)' }}>
                Direct OAuth token setup, webhook endpoints, and credential encryption
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="segmented-control">
              <button
                type="button"
                onClick={() => setActiveSection('account')}
                className={`segmented-item ${activeSection === 'account' ? 'active' : ''}`}
                style={{ padding: '0 11px', fontSize: '0.75rem' }}
              >
                <Key size={13} color={activeSection === 'account' ? '#60a5fa' : 'currentColor'} />
                <span>Account Setup</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('webhooks')}
                className={`segmented-item ${activeSection === 'webhooks' ? 'active' : ''}`}
                style={{ padding: '0 11px', fontSize: '0.75rem' }}
              >
                <Globe size={13} color={activeSection === 'webhooks' ? '#60a5fa' : 'currentColor'} />
                <span>Webhooks & Vault</span>
              </button>
            </div>

            <button onClick={onClose} className="btn-icon" title="Close Settings">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Modal Body — Zero-Scrollbar Tabbed Content */}
        <div className="modal-body">
          {activeSection === 'account' ? (
            account ? (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Connected Account Telemetry Card */}
                <div
                  style={{
                    padding: '16px 18px',
                    borderRadius: 10,
                    background: '#0c0c0f',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 14
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    {account.profile_picture_url ? (
                      <img
                        src={account.profile_picture_url}
                        alt={account.username}
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          objectFit: 'cover',
                          border: '1px solid var(--status-success-border)'
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          background: 'var(--brand-subtle)',
                          border: '1px solid var(--brand-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <InstagramIcon size={20} color="#60a5fa" />
                      </div>
                    )}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                          @{account.username}
                        </strong>
                        <span className="badge badge-active">
                          <span className="status-dot online" style={{ width: 5, height: 5 }} />
                          {account.connection_status}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                        IG Business ID: <span style={{ color: 'var(--text-secondary)' }}>{account.instagram_user_id}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleDisconnect}
                    disabled={isDisconnecting}
                    className="btn-danger-ghost"
                    style={{ border: '1px solid var(--status-danger-border)' }}
                  >
                    <Trash2 size={13} />
                    <span>{isDisconnecting ? 'Revoking...' : 'Disconnect Account'}</span>
                  </button>
                </div>

                {/* Quick Status Summary Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div
                    style={{
                      padding: '13px 15px',
                      borderRadius: 10,
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                      Token Storage
                    </div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>
                      Fernet AES-128 Encrypted
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Persisted in local credential vault
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '13px 15px',
                      borderRadius: 10,
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                      Graph API Permissions
                    </div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--status-success-text)', marginTop: 4 }}>
                      Comments & Direct Messaging
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Ready for real-time webhook events
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Compact 3-Step Setup Strip */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: '#0c0c0f',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      <Sparkles size={14} color="#60a5fa" />
                      <span>Quick 2-Minute Token Setup (Development Mode — No Business Verification)</span>
                    </div>
                    <a
                      href="https://developers.facebook.com/tools/explorer/"
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: '0.72rem',
                        color: '#60a5fa',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        textDecoration: 'none',
                        fontWeight: 500
                      }}
                    >
                      <span>Graph API Explorer</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    <div style={{ padding: '8px 10px', borderRadius: 7, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}>
                      <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 2 }}>1. Create Meta App</strong>
                      Create a Business App at{' '}
                      <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" style={{ color: '#60a5fa' }}>
                        Meta Developers
                      </a>{' '}
                      in Dev Mode.
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 7, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}>
                      <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 2 }}>2. Add Scopes</strong>
                      Grant <code style={{ color: '#93c5fd' }}>instagram_basic</code>, <code style={{ color: '#93c5fd' }}>manage_comments</code> &amp; <code style={{ color: '#93c5fd' }}>manage_messages</code>.
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 7, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}>
                      <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 2 }}>3. Generate & Paste</strong>
                      Generate token for your linked IG Professional page and paste below.
                    </div>
                  </div>
                </div>

                {connectError && (
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: 'var(--status-danger-bg)',
                      border: '1px solid var(--status-danger-border)',
                      color: 'var(--status-danger-text)',
                      fontSize: '0.76rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}
                  >
                    <AlertCircle size={14} style={{ flexShrink: 0 }} />
                    <span>{connectError}</span>
                  </div>
                )}

                <form onSubmit={handleConnectToken} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Key size={13} color="#60a5fa" />
                        <span>Meta / Instagram User Access Token</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowAdvanced(!showAdvanced)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#60a5fa',
                          fontSize: '0.72rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <Sliders size={12} />
                        <span>{showAdvanced ? 'Hide Advanced Options' : '60-Day Auto-Extend & Manual ID'}</span>
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="password"
                        placeholder="Paste EAAB... token from Graph API Explorer"
                        value={accessToken}
                        onChange={(e) => setAccessToken(e.target.value)}
                        className="input-text"
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', flex: 1 }}
                        required
                      />
                      <button type="submit" disabled={isConnecting} className="btn-accent" style={{ height: 36, paddingInline: 16 }}>
                        {isConnecting ? 'Verifying...' : 'Verify & Connect'}
                      </button>
                    </div>
                  </div>

                  {showAdvanced && (
                    <div
                      className="animate-fade-in"
                      style={{
                        padding: 12,
                        borderRadius: 9,
                        background: '#0c0c0f',
                        border: '1px solid var(--border-subtle)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, 1fr)',
                        gap: 10
                      }}
                    >
                      <div>
                        <label style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', display: 'block', marginBottom: 4 }}>
                          Meta App ID
                        </label>
                        <input
                          type="text"
                          placeholder="Optional"
                          value={customAppId}
                          onChange={(e) => setCustomAppId(e.target.value)}
                          className="input-text"
                          style={{ height: 32, fontSize: '0.74rem' }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', display: 'block', marginBottom: 4 }}>
                          Meta App Secret
                        </label>
                        <input
                          type="password"
                          placeholder="Optional"
                          value={customAppSecret}
                          onChange={(e) => setCustomAppSecret(e.target.value)}
                          className="input-text"
                          style={{ height: 32, fontSize: '0.74rem' }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', display: 'block', marginBottom: 4 }}>
                          IG Business ID
                        </label>
                        <input
                          type="text"
                          placeholder="Auto-detected"
                          value={customIgId}
                          onChange={(e) => setCustomIgId(e.target.value)}
                          className="input-text"
                          style={{ height: 32, fontSize: '0.74rem' }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', display: 'block', marginBottom: 4 }}>
                          IG Username
                        </label>
                        <input
                          type="text"
                          placeholder="Auto-detected"
                          value={customUsername}
                          onChange={(e) => setCustomUsername(e.target.value)}
                          className="input-text"
                          style={{ height: 32, fontSize: '0.74rem' }}
                        />
                      </div>
                    </div>
                  )}
                </form>
              </div>
            )
          ) : (
            /* TAB 2: WEBHOOKS & SECURITY VAULT */
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                  <Globe size={15} color="#60a5fa" />
                  <h4 style={{ fontSize: '0.86rem', fontWeight: 600 }}>Meta App Webhook Subscription</h4>
                </div>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  In your Meta App Dashboard under <strong>Webhooks &gt; Instagram</strong>, configure the endpoint below and subscribe to <code className="mono-chip">comments</code> and <code className="mono-chip">messages</code>:
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
                {/* Callback URL */}
                <div>
                  <label style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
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
                      type="button"
                      onClick={() => copyToClipboard(webhookCallbackUrl, 'url')}
                      className="btn-secondary"
                      style={{ height: 36, paddingInline: 12 }}
                      title="Copy Callback URL"
                    >
                      {copiedUrl ? <Check size={14} color="var(--status-success-text)" /> : <Copy size={14} />}
                      <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* Verify Token */}
                <div>
                  <label style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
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
                      type="button"
                      onClick={() => copyToClipboard(verifyToken, 'token')}
                      className="btn-secondary"
                      style={{ height: 36, paddingInline: 12 }}
                      title="Copy Verify Token"
                    >
                      {copiedToken ? <Check size={14} color="var(--status-success-text)" /> : <Copy size={14} />}
                      <span>{copiedToken ? 'Copied' : 'Copy'}</span>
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
                  alignItems: 'center',
                  gap: 12,
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)'
                }}
              >
                <Shield size={18} color="#60a5fa" style={{ flexShrink: 0 }} />
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Encrypted Credential Vault:</strong> Access tokens are encrypted at rest using symmetric Fernet (AES-128-CBC + HMAC) before persisting to storage.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
            META GRAPH API v21.0
          </span>
          <button onClick={onClose} className="btn-primary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
