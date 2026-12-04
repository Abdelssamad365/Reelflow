import React, { useState, useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { Navbar } from './components/Navbar';
import { Overview } from './components/Overview';
import { ReelGallery } from './components/ReelGallery';
import { AutomationsList } from './components/AutomationsList';
import { ActivityLogs } from './components/ActivityLogs';
import { AutomationBuilder } from './components/AutomationBuilder';
import { SimulatorModal } from './components/SimulatorModal';
import { AccountModal } from './components/AccountModal';
import { AuthScreen } from './components/AuthScreen';
import { api, getActiveWorkspaceId, setActiveWorkspaceId } from './services/api';
import { supabase } from './services/supabase';
import {
  InstagramAccount,
  MediaItem,
  Automation,
  OverviewMetrics,
  ActivityLogItem,
  Me
} from './types';

const OAUTH_ERRORS: Record<string, string> = {
  cancelled: 'Instagram connection was cancelled.',
  expired: 'That connection link expired. Please try again.',
  forbidden: "You don't have access to that workspace.",
  exchange_failed: "Instagram didn't accept the connection. Please try again.",
};

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined); // undefined = loading
  const [me, setMe] = useState<Me | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [account, setAccount] = useState<InstagramAccount | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal States
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState<Automation | null>(null);
  const [targetMediaForBuilder, setTargetMediaForBuilder] = useState<MediaItem | null>(null);

  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatorTargetMediaId, setSimulatorTargetMediaId] = useState<string | undefined>(undefined);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettingsAtStep = () => setSettingsOpen(true);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = async () => {
    try {
      const [acc, med, autos, met, acts] = await Promise.all([
        api.getAccountStatus().catch(() => null),
        api.listMedia().catch(() => []),
        api.listAutomations().catch(() => []),
        api.getOverviewMetrics().catch(() => null),
        api.getActivityLogs({ limit: 50 }).catch(() => ({ items: [], total: 0 })),
      ]);

      setAccount(acc || null);
      setMedia(med);
      setAutomations(autos);
      if (met) setMetrics(met);
      setActivityLogs(acts.items);
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  };

  // Session: Supabase keeps it in storage and refreshes tokens itself.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // On sign-in: load the user's workspaces, keep the last-used one if still a member.
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    api.getMe().then((profile) => {
      setMe(profile);
      const stored = getActiveWorkspaceId();
      const ws = profile.workspaces.find((w) => w.id === stored) || profile.workspaces[0];
      setActiveWorkspaceId(ws?.id || '');
      loadData();
    }).catch((err) => showToast(`Couldn't load your workspace: ${err.message}`));
  }, [userId]);

  // Result of the Instagram OAuth redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected')) showToast('Instagram account connected.');
    const oauthError = params.get('oauth_error');
    if (oauthError) showToast(OAUTH_ERRORS[oauthError] || oauthError);
    if (params.has('connected') || oauthError) window.history.replaceState({}, '', window.location.pathname);
  }, []);

  const handleSignOut = async () => {
    // Revoke server-side; if Supabase is unreachable, still forget the session on this device.
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
    setActiveWorkspaceId('');
    setMe(null);
    setAccount(null);
    setMedia([]);
    setAutomations([]);
    setMetrics(null);
    setActivityLogs([]);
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

  if (session === undefined) return null;
  if (!session) return <AuthScreen />;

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
        onOpenSettings={() => openSettingsAtStep()}
        userEmail={me?.email}
        onSignOut={handleSignOut}
      />

      {/* Main Workspace Area */}
      <main style={{ maxWidth: 1380, width: '100%', margin: '0 auto', padding: '28px 24px 48px', flex: 1 }}>
        {activeTab === 'overview' && (
          <Overview
            metrics={metrics}
            account={account}
            recentActivity={activityLogs}
            onNavigate={setActiveTab}
            onOpenSimulator={() => handleOpenSimulator()}
            onOpenSettings={() => openSettingsAtStep()}
          />
        )}

        {activeTab === 'reels' && (
          <ReelGallery
            media={media}
            account={account}
            onConfigureAutomation={handleConfigureFromReel}
            onOpenSimulator={handleOpenSimulator}
            onOpenSettings={() => openSettingsAtStep()}
          />
        )}

        {activeTab === 'automations' && (
          <AutomationsList
            automations={automations}
            media={media}
            account={account}
            onOpenSettings={() => openSettingsAtStep()}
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
        <AccountModal
          account={account}
          onClose={() => setSettingsOpen(false)}
          onAccountUpdated={loadData}
        />
      )}
    </div>
  );
};

export default App;
