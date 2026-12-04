import React, { useState } from 'react';
import { X, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { InstagramAccount } from '../types';
import { api } from '../services/api';

interface AccountModalProps {
  account: InstagramAccount | null;
  onClose: () => void;
  onAccountUpdated: () => void;
}

/** Connect, inspect, or disconnect the workspace's Instagram account. */
export const AccountModal: React.FC<AccountModalProps> = ({ account, onClose, onAccountUpdated }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [token, setToken] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const connectWithInstagram = () => run(async () => {
    const { configured, oauth_url } = await api.getOAuthUrl();
    if (!configured || !oauth_url) throw new Error('Instagram login is not configured on the server yet.');
    window.location.href = oauth_url;
  });

  const connectWithToken = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.connectAccount({ access_token: token.trim() });
      setToken('');
      onAccountUpdated();
    });
  };

  const disconnect = () => {
    if (!confirm(`Disconnect @${account?.username}? Its automations and history will be deleted.`)) return;
    run(async () => {
      await api.disconnectAccount();
      onAccountUpdated();
    });
  };

  const daysLeft = account?.token_expires_at
    ? Math.max(0, Math.floor((new Date(account.token_expires_at).getTime() - Date.now()) / 86_400_000))
    : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface animate-fade-in" style={{ width: '100%', maxWidth: 480 }}
        onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
        <div className="modal-header">
          <h2 id="account-modal-title" style={{ fontSize: '0.95rem', fontWeight: 600 }}>Instagram account</h2>
          <button onClick={onClose} className="btn-icon" aria-label="Close"><X size={16} /></button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && (
            <div role="alert" style={{ display: 'flex', gap: 8, fontSize: '0.8rem', color: 'var(--status-danger-text)' }}>
              <AlertCircle size={15} /> <span>{error}</span>
            </div>
          )}

          {account ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {account.profile_picture_url && (
                <img src={account.profile_picture_url} alt="" width={40} height={40} style={{ borderRadius: '50%' }} />
              )}
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>@{account.username}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {account.connection_status === 'CONNECTED'
                    ? `Connected${daysLeft !== null ? ` · access renews automatically (${daysLeft} days left)` : ''}`
                    : 'Connection expired. Reconnect to resume automations.'}
                </div>
              </div>
            </div>
          ) : (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Connect an Instagram Business or Creator account. You'll sign in on Instagram and approve
              comment and message access; you can disconnect at any time.
            </p>
          )}

          <button onClick={connectWithInstagram} disabled={busy} className="btn-accent" style={{ justifyContent: 'center' }}>
            <InstagramIcon size={15} color="#ffffff" />
            <span>{account ? 'Reconnect with Instagram' : 'Connect with Instagram'}</span>
          </button>

          <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} aria-expanded={showAdvanced}
            style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none',
              color: 'var(--text-tertiary)', fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}>
            {showAdvanced ? <ChevronDown size={13} /> : <ChevronRight size={13} />} Advanced: use an access token
          </button>
          {showAdvanced && (
            <form onSubmit={connectWithToken} style={{ display: 'flex', gap: 8 }}>
              <input className="input-text" type="password" placeholder="Paste access token" value={token}
                aria-label="Access token" onChange={(e) => setToken(e.target.value)} style={{ flex: 1 }} />
              <button type="submit" className="btn-outline" disabled={busy || !token.trim()}>Connect</button>
            </form>
          )}
        </div>

        {account && (
          <div className="modal-footer">
            <button onClick={disconnect} disabled={busy} className="btn-danger-ghost">Disconnect account</button>
          </div>
        )}
      </div>
    </div>
  );
};
