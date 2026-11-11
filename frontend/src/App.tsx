import React, { useState, useEffect } from 'react';
import { CheckCircle2, X, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Overview } from './components/Overview';
import { ReelGallery } from './components/ReelGallery';
import { AutomationsList } from './components/AutomationsList';
import { ActivityLogs } from './components/ActivityLogs';
import { AutomationBuilder } from './components/AutomationBuilder';
import { SimulatorModal } from './components/SimulatorModal';
import { SettingsModal } from './components/SettingsModal';
import { api, setStoredAdminPassword } from './services/api';
import {
  InstagramAccount,
  MediaItem,
  Automation,
  OverviewMetrics,
  ActivityLogItem,
  WebhookStatus,
  LockStatus
} from './types';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [account, setAccount] = useState<InstagramAccount | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus | null>(null);
  const [lockStatus, setLockStatus] = useState<LockStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Unlock Screen State
  const [unlockPasswordInput, setUnlockPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Modal States
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState<Automation | null>(null);
  const [targetMediaForBuilder, setTargetMediaForBuilder] = useState<MediaItem | null>(null);

  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatorTargetMediaId, setSimulatorTargetMediaId] = useState<string | undefined>(undefined);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialStep, setSettingsInitialStep] = useState<1 | 2 | 3 | undefined>(undefined);

  const openSettingsAtStep = (step?: 1 | 2 | 3) => {
    setSettingsInitialStep(step);
    setSettingsOpen(true);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = async () => {
    try {
      const lock = await api.getLockStatus().catch(() => null);
      if (lock) {
        setLockStatus(lock);
        if (lock.password_configured && !lock.unlocked) {
          return;
        }
      }

      const [acc, med, autos, met, acts, wh] = await Promise.all([
        api.getAccountStatus().catch(() => null),
        api.listMedia().catch(() => []),
        api.listAutomations().catch(() => []),
        api.getOverviewMetrics().catch(() => null),
        api.getActivityLogs({ limit: 50 }).catch(() => ({ items: [], total: 0 })),
        api.getWebhookStatus().catch(() => null),
      ]);

      setAccount(acc || null);
      setMedia(med);
      setAutomations(autos);
      if (met) setMetrics(met);
      setActivityLogs(acts.items);
      if (wh) setWebhookStatus(wh);
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUnlockDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPasswordInput.trim()) return;
    setIsUnlocking(true);
    setUnlockError(null);
    try {
      await api.unlockDashboard(unlockPasswordInput.trim());
      setStoredAdminPassword(unlockPasswordInput.trim());
      setUnlockPasswordInput('');
      await loadData();
      showToast('Dashboard unlocked.');
    } catch (err: any) {
      setUnlockError(err.message || 'Invalid password');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleSyncMedia = async () => {
    setIsSyncing(true);
    try {
      const synced = await api.syncMedia();
      setMedia(synced);
      showToast('Media library synchronized with Meta Graph API.');
      loadData();
    } catch (err: any) {
      showToast(`Sync failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfigureFromReel = (m: MediaItem) => {
    const existingAuto = automations.find((a) => a.media_id === m.media_id);
    if (existingAuto) {
      setEditingAutomation(existingAuto);
      setTargetMediaForBuilder(m);
    } else {
      setEditingAutomation(null);
      setTargetMediaForBuilder(m);
    }
    setBuilderOpen(true);
  };

  const handleSaveAutomation = async (data: Partial<Automation>) => {
    try {
      if (editingAutomation) {
        await api.updateAutomation(editingAutomation.id, data);
        showToast('Automation rule updated.');
      } else {
        await api.createAutomation(data);
        showToast('Automation rule deployed and active.');
      }
      setBuilderOpen(false);
      setEditingAutomation(null);
      setTargetMediaForBuilder(null);
      loadData();
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    }
  };

  const handleToggleAutomation = async (id: string) => {
    try {
      const updated = await api.toggleAutomation(id);
      showToast(`Rule status changed to ${updated.status}.`);
      loadData();
    } catch (err: any) {
      showToast(`Toggle failed: ${err.message}`);
    }
  };

  const handleDeleteAutomation = async (id: string) => {
    if (!confirm('Are you sure you want to delete this automation rule?')) return;
    try {
      await api.deleteAutomation(id);
      showToast('Automation rule deleted.');
      loadData();
    } catch (err: any) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  const handleOpenSimulator = (mediaId?: string) => {
    setSimulatorTargetMediaId(mediaId);
    setSimulatorOpen(true);
  };

  if (lockStatus?.password_configured && !lockStatus?.unlocked) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: 'var(--bg-base)'
        }}
      >
        <div
          className="surface-card animate-scale-in"
          style={{
            maxWidth: 420,
            width: '100%',
            padding: '32px 28px',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                background: 'rgba(139, 92, 246, 0.14)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#c4b5fd'
              }}
            >
              <Lock size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                ReelFlow Workspace Locked
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Enter your single-user Admin Password to access this dashboard
              </p>
            </div>
          </div>

          {unlockError && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--status-danger-bg)',
                border: '1px solid var(--status-danger-border)',
                color: 'var(--status-danger-text)',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 14
              }}
            >
              <AlertCircle size={14} />
              <span>{unlockError}</span>
            </div>
          )}

          <form onSubmit={handleUnlockDashboard} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Admin Password
              </label>
              <input
                type="password"
                className="input-control"
                placeholder="Enter your dashboard password..."
                value={unlockPasswordInput}
                onChange={(e) => setUnlockPasswordInput(e.target.value)}
                autoFocus
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isUnlocking || !unlockPasswordInput.trim()}
              style={{ width: '100%', justifyContent: 'center', height: 40 }}
            >
              <ShieldCheck size={16} />
              {isUnlocking ? 'Verifying...' : 'Unlock Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Executive Floating Toast Notification */}
      {toastMessage && (
        <div
          className="animate-fade-in"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 9999,
            padding: '11px 16px',
            borderRadius: 10,
            background: '#18181c',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            color: 'var(--text-primary)',
            fontSize: '0.8125rem',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}
        >
          <CheckCircle2 size={16} color="var(--status-success-text)" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-tertiary)',
              cursor: 'pointer',
              display: 'flex',
              marginLeft: 4
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        account={account}
        onSyncMedia={handleSyncMedia}
        isSyncing={isSyncing}
        onOpenSimulator={handleOpenSimulator}
        onOpenSettings={() => openSettingsAtStep(undefined)}
      />

      {/* Main Workspace Area */}
      <main style={{ maxWidth: 1380, width: '100%', margin: '0 auto', padding: '28px 24px 48px', flex: 1 }}>
        {activeTab === 'overview' && (
          <Overview
            metrics={metrics}
            account={account}
            recentActivity={activityLogs}
            webhookStatus={webhookStatus}
            lockStatus={lockStatus}
            onNavigate={setActiveTab}
            onOpenSimulator={() => handleOpenSimulator()}
            onOpenSettings={(step) => openSettingsAtStep(step)}
          />
        )}

        {activeTab === 'reels' && (
          <ReelGallery
            media={media}
            account={account}
            onConfigureAutomation={handleConfigureFromReel}
            onOpenSimulator={handleOpenSimulator}
            onOpenSettings={() => openSettingsAtStep(undefined)}
          />
        )}

        {activeTab === 'automations' && (
          <AutomationsList
            automations={automations}
            media={media}
            account={account}
            onOpenSettings={() => openSettingsAtStep(undefined)}
            onEdit={(auto) => {
              setEditingAutomation(auto);
              const m = media.find((item) => item.media_id === auto.media_id) || null;
              setTargetMediaForBuilder(m);
              setBuilderOpen(true);
            }}
            onToggleStatus={handleToggleAutomation}
            onDelete={handleDeleteAutomation}
            onCreateNew={() => {
              setEditingAutomation(null);
              setTargetMediaForBuilder(null);
              setBuilderOpen(true);
            }}
            onOpenSimulator={handleOpenSimulator}
          />
        )}

        {activeTab === 'activity' && (
          <ActivityLogs logs={activityLogs} onRefresh={loadData} />
        )}
      </main>

      {/* Modals */}
      {builderOpen && (
        <AutomationBuilder
          initialData={editingAutomation}
          targetMedia={targetMediaForBuilder}
          allMedia={media}
          onSave={handleSaveAutomation}
          onClose={() => {
            setBuilderOpen(false);
            setEditingAutomation(null);
            setTargetMediaForBuilder(null);
          }}
        />
      )}

      {simulatorOpen && (
        <SimulatorModal
          media={media}
          defaultMediaId={simulatorTargetMediaId}
          onClose={() => setSimulatorOpen(false)}
          onExecutionCompleted={loadData}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          account={account}
          initialStep={settingsInitialStep}
          onClose={() => {
            setSettingsOpen(false);
            setSettingsInitialStep(undefined);
          }}
          onAccountUpdated={loadData}
        />
      )}
    </div>
  );
};

export default App;
