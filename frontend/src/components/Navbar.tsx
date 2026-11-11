import React from 'react';
import {
  Video,
  Zap,
  BarChart3,
  History,
  Settings,
  RefreshCw,
  Terminal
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
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  account,
  onSyncMedia,
  isSyncing,
  onOpenSimulator,
  onOpenSettings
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
        background: 'rgba(9, 9, 11, 0.84)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '10px 24px'
      }}
    >
      <div
        style={{
          maxWidth: 1380,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap'
        }}
      >
        {/* Brand Identity */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 11, cursor: 'pointer', userSelect: 'none' }}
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
              justifyContent: 'center'
            }}
          >
            <Zap size={16} color="#60a5fa" fill="#3b82f6" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  letterSpacing: '-0.025em',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-display)'
                }}
              >
                ReelFlow
              </span>
              <span
                style={{
                  fontSize: '0.65rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 500,
                  padding: '1px 6px',
                  borderRadius: 4,
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                ENTERPRISE
              </span>
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginTop: -1 }}>
              Instagram Comment & DM Engine
            </div>
          </div>
        </div>

        {/* Center Segmented Navigation */}
        <nav className="segmented-control" aria-label="Main Navigation">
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

        {/* Right Actions & Account Telemetry */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Connected Account Pill or Connect Button */}
          {account ? (
            <div
              onClick={onOpenSettings}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 11px',
                borderRadius: 7,
                background: 'rgba(255, 255, 255, 0.025)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.78rem',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease'
              }}
              title="Connected Meta Business Account"
            >
              <span className="status-dot online" />
              <InstagramIcon size={13} color="#a1a1aa" />
              <span style={{ fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                @{account.username}
              </span>
            </div>
          ) : (
            <button
              onClick={onOpenSettings}
              style={{
                padding: '6px 13px',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 7,
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)',
                transition: 'transform 0.15s ease'
              }}
            >
              <InstagramIcon size={14} color="#ffffff" />
              <span>Connect Instagram</span>
            </button>
          )}

          {/* Sync Button */}
          <button
            onClick={onSyncMedia}
            disabled={isSyncing}
            className="btn-outline"
            style={{ padding: '7px 11px' }}
            title="Synchronize latest Reels from Meta Graph API"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Media'}</span>
          </button>

          {/* Test Simulator Trigger */}
          <button
            onClick={() => onOpenSimulator()}
            className="btn-secondary"
            style={{ padding: '7px 12px' }}
            title="Open Offline Event Simulator"
          >
            <Terminal size={14} color="#60a5fa" />
            <span>Simulator</span>
          </button>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            className="btn-outline"
            style={{ padding: 7 }}
            title="Meta Graph API & Webhook Settings"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
