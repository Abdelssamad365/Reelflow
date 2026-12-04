import React from 'react';
import {
  Video,
  Zap,
  BarChart3,
  History,
  Settings,
  RefreshCw,
  Terminal,
  LogOut
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { InstagramAccount } from '../types';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  account: InstagramAccount | null;
  onSyncMedia: () => void;
  isSyncing: boolean;
  onOpenSimulator: (mediaId?: string) => void;
  onOpenSettings: () => void;
  userEmail?: string | null;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  account,
  onSyncMedia,
  isSyncing,
  onOpenSimulator,
  onOpenSettings,
  userEmail,
  onSignOut
}) => {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'reels', label: 'Media Library', icon: Video },
    { id: 'automations', label: 'Automations', icon: Zap },
    { id: 'activity', label: 'Execution Logs', icon: History },
  ];

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'rgba(9, 9, 11, 0.86)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '10px 24px'
      }}
    >
      <div className="navbar-grid">
        {/* Left: Brand Identity */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 11, cursor: 'pointer', userSelect: 'none', justifySelf: 'start' }}
          onClick={() => setActiveTab('overview')}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
              border: '1px solid rgba(59, 130, 246, 0.35)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 2px 6px rgba(0, 0, 0, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Zap size={16} color="#60a5fa" fill="#3b82f6" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  letterSpacing: '-0.025em',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-display)',
                  lineHeight: 1.1
                }}
              >
                ReelFlow
              </span>
              <span
                style={{
                  fontSize: '0.62rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                  lineHeight: 1
                }}
              >
                ENTERPRISE
              </span>
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', marginTop: 2, lineHeight: 1 }}>
              Instagram Comment & DM Engine
            </div>
          </div>
        </div>

        {/* Center: Segmented Navigation */}
        <nav className="segmented-control" aria-label="Main Navigation" style={{ justifySelf: 'center' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`segmented-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={14} color={isActive ? '#60a5fa' : 'currentColor'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Actions & Account Telemetry */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifySelf: 'end' }}>
          {account ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn-outline"
              style={{
                padding: '0 11px',
                background: 'rgba(255, 255, 255, 0.025)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.75rem',
                color: 'var(--text-primary)'
              }}
              title="Connected Meta Business Account"
            >
              <span className="status-dot online" />
              <InstagramIcon size={13} color="#a1a1aa" />
              <span>@{account.username}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn-accent"
            >
              <InstagramIcon size={14} color="#ffffff" />
              <span>Connect Instagram</span>
            </button>
          )}

          {/* Sync Button */}
          <button
            type="button"
            onClick={onSyncMedia}
            disabled={isSyncing}
            className="btn-outline"
            title="Synchronize latest Reels from Meta Graph API"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Media'}</span>
          </button>

          {/* Test Simulator Trigger */}
          <button
            type="button"
            onClick={() => onOpenSimulator()}
            className="btn-secondary"
            title="Open Offline Event Simulator"
          >
            <Terminal size={14} color="#60a5fa" />
            <span>Simulator</span>
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-icon"
            style={{ width: 34, height: 34 }}
            title="Instagram account"
            aria-label="Instagram account"
          >
            <Settings size={15} />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="btn-icon"
            style={{ width: 34, height: 34 }}
            title={userEmail ? `Sign out ${userEmail}` : 'Sign out'}
            aria-label="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
