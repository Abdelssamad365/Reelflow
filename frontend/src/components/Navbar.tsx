import {
  Video,
  Zap,
  BarChart3,
  History,
  Settings,
  RefreshCw,
  PlayCircle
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
    { id: 'reels', label: 'Reels & Posts', icon: Video },
    { id: 'automations', label: 'Automations', icon: Zap },
    { id: 'activity', label: 'Activity Logs', icon: History },
  ];

  return (
    <header className="sticky top-0 z-50 glass-panel" style={{ borderRadius: 0, borderTop: 0, borderLeft: 0, borderRight: 0, padding: '12px 24px' }}>
      <div style={{ maxWidth: 1400, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        {/* Brand / Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => setActiveTab('overview')}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 50%, #6366f1 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(236, 72, 153, 0.35)'
          }}>
            <Zap size={20} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', background: 'linear-gradient(to right, #ffffff, #cbd5e1)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                ReelFlow
              </span>
              <span className="badge badge-active" style={{ fontSize: '0.65rem', padding: '2px 6px' }}>v1.0</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Per-Reel DM & Comment Engine</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(15, 23, 42, 0.6)', padding: 4, borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 16px',
                  borderRadius: 8,
                  fontSize: '0.875rem',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#ffffff' : 'var(--text-muted)',
                  background: isActive ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(99, 102, 241, 0.2) 100%)' : 'transparent',
                  border: isActive ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={16} color={isActive ? '#a78bfa' : 'currentColor'} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Actions & Account Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Test Simulator Trigger */}
          <button
            onClick={() => onOpenSimulator()}
            className="btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.8rem', borderColor: 'rgba(139, 92, 246, 0.4)' }}
            title="Open Local Comment Simulator"
          >
            <PlayCircle size={15} color="#a78bfa" />
            <span>Test Simulator</span>
          </button>

          {/* Sync Button */}
          <button
            onClick={onSyncMedia}
            disabled={isSyncing}
            className="btn-outline"
            style={{ padding: '8px 12px' }}
            title="Sync latest Reels from Instagram"
          >
            <RefreshCw size={15} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Reels'}</span>
          </button>

          {/* Connected Instagram Account */}
          {account && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 10,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.8rem'
              }}
            >
              <InstagramIcon size={15} color="#ec4899" />
              <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>@{account.username}</span>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981' }} />
            </div>
          )}

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            className="btn-outline"
            style={{ padding: 8 }}
            title="Settings & Meta Credentials"
          >
            <Settings size={17} />
          </button>
        </div>
      </div>
    </header>
  );
};
