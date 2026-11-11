import React from 'react';
import {
  Zap,
  Plus,
  Play,
  Pause,
  Trash2,
  Edit2,
  CheckCircle2,
  Send,
  Link2,
  ShieldAlert,
  PlayCircle
} from 'lucide-react';
import { Automation, MediaItem } from '../types';

interface AutomationsListProps {
  automations: Automation[];
  media: MediaItem[];
  onEdit: (automation: Automation) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
  onOpenSimulator: (mediaId?: string) => void;
}

export const AutomationsList: React.FC<AutomationsListProps> = ({
  automations,
  media,
  onEdit,
  onToggleStatus,
  onDelete,
  onCreateNew,
  onOpenSimulator
}) => {
  const getMediaForAuto = (mediaId?: string) => {
    if (!mediaId) return null;
    return media.find((m) => m.media_id === mediaId);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '18px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Per-Reel Automation Rules</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Configure keyword triggers, replies, and resources for individual Reels independently.
          </p>
        </div>

        <button onClick={onCreateNew} className="btn-primary">
          <Plus size={16} />
          <span>New Reel Automation</span>
        </button>
      </div>

      {automations.length === 0 ? (
        <div className="glass-panel" style={{ padding: 48, textAlign: 'center' }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: 'rgba(139, 92, 246, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}
          >
            <Zap size={26} color="#8b5cf6" />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 8 }}>No Automations Configured Yet</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: 450, margin: '0 auto 20px' }}>
            Choose a Reel from your library and set up automated comment replies, DM delivery, and follow-gate verification.
          </p>
          <button onClick={onCreateNew} className="btn-primary">
            <Plus size={16} />
            <span>Create Your First Automation</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {automations.map((auto) => {
            const linkedMedia = getMediaForAuto(auto.media_id);
            const isActive = auto.status === 'ACTIVE';

            return (
              <div
                key={auto.id}
                className="glass-panel"
                style={{
                  padding: '18px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 16
                }}
              >
                {/* Left: Info & Target Reel */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 280, flex: 2 }}>
                  {linkedMedia?.thumbnail_url ? (
                    <img
                      src={linkedMedia.thumbnail_url}
                      alt="Reel"
                      style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.05)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--border-subtle)'
                      }}
                    >
                      <Zap size={22} color="#a78bfa" />
                    </div>
                  )}

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>{auto.name}</h4>
                      <span className={`badge ${isActive ? 'badge-active' : 'badge-paused'}`}>
                        {auto.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                        Target: {linkedMedia ? `Reel #${linkedMedia.media_id.slice(-6)}` : 'Account Default'}
                      </span>
                      <span style={{ color: 'var(--border-subtle)' }}>•</span>
                      <span style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                        Trigger: <strong>{auto.trigger_type}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Center: Triggers & Features Badge Pills */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 2 }}>
                  {auto.keywords && auto.keywords.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {auto.keywords.slice(0, 3).map((kw, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: 'rgba(139, 92, 246, 0.15)',
                            color: '#c4b5fd',
                            border: '1px solid rgba(139, 92, 246, 0.3)'
                          }}
                        >
                          {kw}
                        </span>
                      ))}
                      {auto.keywords.length > 3 && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                          +{auto.keywords.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 6 }}>
                    {auto.public_reply_enabled && (
                      <span style={{ fontSize: '0.75rem', padding: '3px 8px', borderRadius: 6, background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={12} /> Reply
                      </span>
                    )}
                    {auto.dm_flow_enabled && (
                      <span style={{ fontSize: '0.75rem', padding: '3px 8px', borderRadius: 6, background: 'rgba(236, 72, 153, 0.15)', color: '#f472b6', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Send size={12} /> DM
                      </span>
                    )}
                    {auto.resources && auto.resources.length > 0 && (
                      <span style={{ fontSize: '0.75rem', padding: '3px 8px', borderRadius: 6, background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Link2 size={12} /> {auto.resources.length} {auto.resources.length === 1 ? 'Resource' : 'Resources'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Controls & Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    onClick={() => onOpenSimulator(auto.media_id)}
                    className="btn-outline"
                    title="Simulate Comment on this Rule"
                    style={{ padding: 8 }}
                  >
                    <PlayCircle size={16} color="#34d399" />
                  </button>

                  <button
                    onClick={() => onToggleStatus(auto.id)}
                    className="btn-outline"
                    title={isActive ? 'Pause Automation' : 'Resume Automation'}
                    style={{ padding: 8 }}
                  >
                    {isActive ? <Pause size={16} color="#fbbf24" /> : <Play size={16} color="#34d399" />}
                  </button>

                  <button
                    onClick={() => onEdit(auto)}
                    className="btn-outline"
                    title="Edit Rule"
                    style={{ padding: 8 }}
                  >
                    <Edit2 size={16} />
                  </button>

                  <button
                    onClick={() => onDelete(auto.id)}
                    className="btn-outline"
                    title="Delete Rule"
                    style={{ padding: 8, color: '#f43f5e' }}
                  >
                    <Trash2 size={16} />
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
