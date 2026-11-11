import React, { useState } from 'react';
import {
  X,
  Settings,
  Copy,
  Check,
  Shield,
  Globe,
  Trash2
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

  const webhookCallbackUrl = `${window.location.protocol}//${window.location.hostname}:8000/api/webhooks/instagram`;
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

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your Instagram account and purge stored tokens?')) {
      return;
    }
    setIsDisconnecting(true);
    try {
      await api.disconnectAccount();
      onAccountUpdated();
      onClose();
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
        style={{ width: '100%', maxWidth: 620 }}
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
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Meta Graph API & Webhook Settings</h3>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                Manage professional account credentials, webhook endpoints, and token encryption
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-outline" style={{ padding: 6 }}>
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Connected Account Card */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 10,
              background: '#0c0c0f',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <InstagramIcon size={18} color="var(--text-primary)" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    @{account?.username || 'Not Connected'}
                  </strong>
                  <span className="badge badge-active">
                    <span className="status-dot online" style={{ width: 5, height: 5 }} />
                    {account?.connection_status || 'CONNECTED'}
                  </span>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                  IG Business ID: {account?.instagram_user_id || 'N/A'}
                </div>
              </div>
            </div>

            {account && (
              <button
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                className="btn-danger-ghost"
                style={{ border: '1px solid var(--status-danger-border)' }}
              >
                <Trash2 size={13} />
                <span>Revoke Connection</span>
              </button>
            )}
          </div>

          {/* Webhook Configuration */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Globe size={15} color="#60a5fa" />
              <h4 style={{ fontSize: '0.86rem', fontWeight: 600 }}>Meta App Webhook Subscription</h4>
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              In your Meta Developer Console under <strong>Instagram &gt; Webhooks</strong>, subscribe to the <code className="mono-chip">comments</code> field with these credentials:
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

          {/* Security Guarantee */}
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
              <strong style={{ color: 'var(--text-primary)' }}>Encrypted Credential Vault:</strong> OAuth access tokens are encrypted at rest using symmetric Fernet (AES-128-CBC + HMAC) before persisting to storage.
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
