import React from 'react';
import {
  Zap,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Send,
  Link2,
  ShieldCheck,
  Terminal,
  ArrowRight
} from 'lucide-react';
import { Automation, MediaItem, InstagramAccount } from '../types';
import { InstagramIcon } from './InstagramIcon';

interface AutomationsListProps {
  automations: Automation[];
  media: MediaItem[];
  account?: InstagramAccount | null;
  onEdit: (automation: Automation) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
  onOpenSimulator: (mediaId?: string) => void;
  onOpenSettings?: () => void;
}

export const AutomationsList: React.FC<AutomationsListProps> = ({
  automations,
  media,
  account,
  onEdit,
  onToggleStatus,
  onDelete,
  onCreateNew,
  onOpenSimulator,
  onOpenSettings
}) => {
  const getMediaForAuto = (mediaId?: string) => {
    if (!mediaId) return null;
    return media.find((m) => m.media_id === mediaId);
  };

  const activeCount = automations.filter((a) => a.status === 'ACTIVE').length;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Executive Header Bar */}
      <div
        className="surface-card"
        style={{
          padding: '18px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Automation Rule Registry</h2>
            <span className="badge badge-none tabular-nums">
              {activeCount} Active / {automations.length} Total
            </span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 3 }}>
            Manage per-Reel keyword matchers, public replies, follower gates, and direct message asset flows.
          </p>
        </div>

        <button onClick={onCreateNew} className="btn-primary">
          <Plus size={15} />
          <span>New Automation Rule</span>
        </button>
      </div>

      {automations.length === 0 ? (
        <div className="surface-card" style={{ padding: 52, textAlign: 'center' }}>
          {!account ? (
            <>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: 'rgba(236, 72, 153, 0.1)',
                  border: '1px solid rgba(236, 72, 153, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px'
                }}
              >
                <InstagramIcon size={24} color="#ec4899" />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 6 }}>No Instagram Account Connected</h3>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto 20px' }}>
                Connect your Instagram Professional account to create rules that automatically reply to comments and dispatch DMs.
              </p>
              {onOpenSettings && (
                <button
                  onClick={onOpenSettings}
                  className="btn-primary"
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                    margin: '0 auto',
                    padding: '8px 18px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    border: 'none',
                    boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)'
                  }}
                >
                  <InstagramIcon size={15} color="#ffffff" />
                  <span>Connect Instagram</span>
                </button>
              )}
            </>
          ) : (
            <>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 10,
                  background: 'var(--brand-subtle)',
                  border: '1px solid var(--brand-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px'
                }}
              >
                <Zap size={20} color="#60a5fa" />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 6 }}>No automation rules configured</h3>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto 20px' }}>
                Attach a rule to any synchronized Reel to automatically reply to comments, verify follower eligibility, and dispatch resources via DM.
              </p>
              <button onClick={onCreateNew} className="btn-primary">
                <Plus size={15} />
                <span>Create First Rule</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {automations.map((auto) => {
            const linkedMedia = getMediaForAuto(auto.media_id);
            const isActive = auto.status === 'ACTIVE';

            return (
              <div
                key={auto.id}
                className="surface-card-interactive"
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 18
                }}
              >
                {/* Zone 1: Rule Identity & Target Media */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 260, flex: 1.5 }}>
                  {linkedMedia?.thumbnail_url ? (
                    <img
                      src={linkedMedia.thumbnail_url}
                      alt="Reel"
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 8,
                        objectFit: 'cover',
                        border: '1px solid var(--border-default)',
                        flexShrink: 0
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 8,
                        background: 'rgba(255, 255, 255, 0.03)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--border-subtle)',
                        flexShrink: 0
                      }}
                    >
                      <Zap size={18} color="#60a5fa" />
                    </div>
                  )}

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h4 style={{ fontSize: '0.925rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {auto.name}
                      </h4>
                      <span className={`badge ${isActive ? 'badge-active' : 'badge-paused'}`}>
                        {auto.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {linkedMedia ? `Reel #${linkedMedia.media_id.slice(-6)}` : 'Global Default'}
                      </span>
                      <span>•</span>
                      <span>
                        Matcher: <strong style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{auto.trigger_type}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Zone 2: Keyword Triggers */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1.2, minWidth: 180 }}>
                  {auto.keywords && auto.keywords.length > 0 ? (
                    <>
                      {auto.keywords.slice(0, 4).map((kw, idx) => (
                        <span key={idx} className="mono-chip">
                          {kw}
                        </span>
                      ))}
                      {auto.keywords.length > 4 && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                          +{auto.keywords.length - 4}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="mono-chip" style={{ color: 'var(--text-secondary)' }}>
                      * (Any Comment)
                    </span>
                  )}
                </div>

                {/* Zone 3: Execution Pipeline Stages */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1.4 }}>
                  <span className={`pipeline-pill ${auto.public_reply_enabled ? 'enabled' : ''}`}>
                    <CheckCircle2 size={12} />
                    Reply
                  </span>
                  <ArrowRight size={11} color="var(--text-tertiary)" />
                  <span className={`pipeline-pill ${auto.follower_gate_policy !== 'SKIP' ? 'enabled' : ''}`}>
                    <ShieldCheck size={12} />
                    {auto.follower_gate_policy === 'SKIP' ? 'No Gate' : 'Follow Gate'}
                  </span>
                  <ArrowRight size={11} color="var(--text-tertiary)" />
                  <span className={`pipeline-pill ${auto.dm_flow_enabled ? 'enabled' : ''}`}>
                    <Send size={12} />
                    DM
                  </span>
                  {auto.resources && auto.resources.length > 0 && (
                    <>
                      <ArrowRight size={11} color="var(--text-tertiary)" />
                      <span
                        className="pipeline-pill"
                        style={{
                          background: 'var(--status-success-bg)',
                          color: 'var(--status-success-text)',
                          borderColor: 'var(--status-success-border)'
                        }}
                      >
                        <Link2 size={12} />
                        {auto.resources.length} Asset
                      </span>
                    </>
                  )}
                </div>

                {/* Zone 4: Status Switch & Action Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, paddingRight: 6, borderRight: '1px solid var(--border-subtle)' }}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      onClick={() => onToggleStatus(auto.id)}
                      className={`toggle-switch ${isActive ? 'checked-emerald' : ''}`}
                      title={isActive ? 'Pause rule' : 'Activate rule'}
                    >
                      <span className="toggle-thumb" />
                    </button>
                  </div>

                  <button
                    onClick={() => onOpenSimulator(auto.media_id)}
                    className="btn-outline"
                    title="Simulate Comment on this Rule"
                    style={{ padding: 7 }}
                  >
                    <Terminal size={14} />
                  </button>

                  <button
                    onClick={() => onEdit(auto)}
                    className="btn-outline"
                    title="Edit Rule Configuration"
                    style={{ padding: 7 }}
                  >
                    <Edit2 size={14} />
                  </button>

                  <button
                    onClick={() => onDelete(auto.id)}
                    className="btn-danger-ghost"
                    title="Delete Rule"
                    style={{ padding: 7 }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
