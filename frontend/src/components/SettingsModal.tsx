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
    <div className="modal-overlay">
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: 640,
          background: '#0d1322',
          borderColor: 'rgba(139, 92, 246, 0.4)',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(15, 23, 42, 0.6)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Settings size={18} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Meta Integration & Settings</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Official Meta Graph API webhooks and token management
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-outline" style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Account Status Box */}
          <div
            style={{
              padding: 16,
              borderRadius: 12,
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <InstagramIcon size={22} color="#ec4899" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '0.95rem' }}>@{account?.username || 'Not Connected'}</strong>
                  <span className="badge badge-active">{account?.connection_status || 'UNKNOWN'}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: 2 }}>
                  Meta Instagram Professional ID: {account?.instagram_user_id || 'N/A'}
                </div>
              </div>
            </div>

            {account && (
              <button
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                className="btn-outline"
                style={{ color: '#f43f5e', borderColor: 'rgba(244, 63, 94, 0.3)', padding: '6px 12px', fontSize: '0.78rem' }}
              >
                <Trash2 size={13} />
                <span>Disconnect</span>
              </button>
            )}
          </div>

          {/* Webhook Setup Instructions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Globe size={16} color="#8b5cf6" />
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700 }}>Meta Developer Webhook Configuration</h4>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              In your Meta App Dashboard under <strong>Instagram &gt; Webhooks</strong>, subscribe to the <code>comments</code> field using the parameters below:
            </p>

            {/* Callback URL */}
            <div>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)' }}>CALLBACK URL</label>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <input
                  type="text"
                  readOnly
                  value={webhookCallbackUrl}
                  className="input-text"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                />
                <button
                  onClick={() => copyToClipboard(webhookCallbackUrl, 'url')}
                  className="btn-secondary"
                  style={{ padding: '8px 12px' }}
                >
                  {copiedUrl ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                </button>
              </div>
            </div>

            {/* Verify Token */}
            <div>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)' }}>VERIFY TOKEN</label>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <input
                  type="text"
                  readOnly
                  value={verifyToken}
                  className="input-text"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                />
                <button
                  onClick={() => copyToClipboard(verifyToken, 'token')}
                  className="btn-secondary"
                  style={{ padding: '8px 12px' }}
                >
                  {copiedToken ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                </button>
              </div>
            </div>
          </div>

          {/* Security & Token Vault Guarantee */}
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              display: 'flex',
              gap: 12,
              fontSize: '0.78rem',
              color: '#d1fae5'
            }}
          >
            <Shield size={20} color="#34d399" style={{ flexShrink: 0 }} />
            <div>
              <strong>Fernet Token Encryption at Rest:</strong> Access tokens are encrypted using symmetric Fernet encryption before persisting to SQLite. Instagram passwords are never requested or stored.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            background: 'rgba(15, 23, 42, 0.8)'
          }}
        >
          <button onClick={onClose} className="btn-primary" style={{ padding: '8px 18px' }}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
