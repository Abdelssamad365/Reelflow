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
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Executive Header Bar */}
      <div
        className="surface-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontSize: '1.02rem', fontWeight: 700 }}>Automation Rule Registry</h2>
            <span className="badge badge-none tabular-nums">
              {activeCount} Active / {automations.length} Total
            </span>
          </div>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)', marginTop: 3 }}>
            Manage per-Reel keyword matchers, public replies, follower gates, and direct message asset flows.
          </p>
        </div>

        <button onClick={onCreateNew} className="btn-primary">
          <Plus size={14} />
          <span>New Automation Rule</span>
        </button>
      </div>

      {automations.length === 0 ? (
        <div className="surface-card" style={{ padding: 48, textAlign: 'center' }}>
          {!account ? (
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
                <InstagramIcon size={20} color="#60a5fa" />
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 6 }}>No Instagram Account Connected</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: 420, margin: '0 auto 18px' }}>
                Connect your Instagram Professional account to create rules that automatically reply to comments and dispatch DMs.
              </p>
              {onOpenSettings && (
                <button onClick={onOpenSettings} className="btn-accent">
                  <InstagramIcon size={14} color="#ffffff" />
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
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: 420, margin: '0 auto 18px' }}>
                Attach a rule to any synchronized Reel to automatically reply to comments, verify follower eligibility, and dispatch resources via DM.
              </p>
              <button onClick={onCreateNew} className="btn-primary">
                <Plus size={14} />
                <span>Create First Rule</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {automations.map((auto) => {
            const linkedMedia = getMediaForAuto(auto.media_id);
            const isActive = auto.status === 'ACTIVE';

            return (
              <div
                key={auto.id}
                className="surface-card-interactive rule-row-grid"
                style={{
                  padding: '14px 18px'
                }}
              >
                {/* Zone 1: Rule Identity & Target Media */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0 }}>
                  {linkedMedia?.thumbnail_url ? (
                    <img
                      src={linkedMedia.thumbnail_url}
                      alt="Reel"
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 8,
                        objectFit: 'cover',
                        border: '1px solid var(--border-default)',
                        flexShrink: 0
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 8,
                        background: 'rgba(255, 255, 255, 0.03)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--border-subtle)',
                        flexShrink: 0
                      }}
                    >
                      <Zap size={17} color="#60a5fa" />
                    </div>
                  )}

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h4
                        style={{
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {auto.name}
                      </h4>
                      <span className={`badge ${isActive ? 'badge-active' : 'badge-paused'}`}>
                        {auto.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4, fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {linkedMedia ? `Reel #${linkedMedia.media_id.slice(-6)}` : 'Global Default'}
                      </span>
                      <span>•</span>
                      <span>
                        <strong style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{auto.trigger_type}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Zone 2: Keyword Triggers */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {auto.keywords && auto.keywords.length > 0 ? (
                    <>
                      {auto.keywords.slice(0, 3).map((kw, idx) => (
                        <span key={idx} className="mono-chip">
                          {kw}
                        </span>
                      ))}
                      {auto.keywords.length > 3 && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                          +{auto.keywords.length - 3}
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                  <span className={`pipeline-pill ${auto.public_reply_enabled ? 'enabled' : ''}`}>
                    <CheckCircle2 size={11} />
                    Reply
                  </span>
                  <ArrowRight size={10} color="var(--text-tertiary)" />
                  <span className={`pipeline-pill ${auto.follower_gate_policy !== 'SKIP' ? 'enabled' : ''}`}>
                    <ShieldCheck size={11} />
                    {auto.follower_gate_policy === 'SKIP' ? 'No Gate' : 'Gate'}
                  </span>
                  <ArrowRight size={10} color="var(--text-tertiary)" />
                  <span className={`pipeline-pill ${auto.dm_flow_enabled ? 'enabled' : ''}`}>
                    <Send size={11} />
                    DM
                  </span>
                  {auto.resources && auto.resources.length > 0 && (
                    <>
                      <ArrowRight size={10} color="var(--text-tertiary)" />
                      <span
                        className="pipeline-pill"
                        style={{
                          background: 'var(--status-success-bg)',
                          color: 'var(--status-success-text)',
                          borderColor: 'var(--status-success-border)'
                        }}
                      >
                        <Link2 size={11} />
                        Asset
                      </span>
                    </>
                  )}
                </div>

                {/* Zone 4: Status Switch & Action Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifySelf: 'end' }}>
                  <div style={{ display: 'flex', alignItems: 'center', paddingRight: 8, marginRight: 2, borderRight: '1px solid var(--border-subtle)' }}>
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
                    className="btn-icon"
                    title="Simulate Comment on this Rule"
                  >
                    <Terminal size={14} />
                  </button>

                  <button
                    onClick={() => onEdit(auto)}
                    className="btn-icon"
                    title="Edit Rule Configuration"
                  >
                    <Edit2 size={14} />
                  </button>

                  <button
                    onClick={() => onDelete(auto.id)}
                    className="btn-danger-ghost"
                    style={{ width: 32, padding: 0 }}
                    title="Delete Rule"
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
