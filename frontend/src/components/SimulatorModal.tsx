import React, { useState } from 'react';
import {
  X,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  Send,
  MessageSquare,
  Link2,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { MediaItem } from '../types';
import { api } from '../services/api';

interface SimulatorModalProps {
  media: MediaItem[];
  defaultMediaId?: string;
  onClose: () => void;
  onExecutionCompleted: () => void;
}

export const SimulatorModal: React.FC<SimulatorModalProps> = ({
  media,
  defaultMediaId,
  onClose,
  onExecutionCompleted
}) => {
  const [selectedMediaId, setSelectedMediaId] = useState(defaultMediaId || media[0]?.media_id || '');
  const [commentText, setCommentText] = useState('PLAYBOOK');
  const [commenterUsername, setCommenterUsername] = useState('alex_growth');
  const [isOwnAccount, setIsOwnAccount] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedReel = media.find((m) => m.media_id === selectedMediaId);

  const handleSimulate = async () => {
    if (!selectedMediaId) {
      setError('Please select a target Reel');
      return;
    }
    if (!commentText.trim()) {
      setError('Please enter a comment text');
      return;
    }

    setIsRunning(true);
    setError(null);
    setResult(null);

    try {
      const resp = await api.simulateComment({
        media_id: selectedMediaId,
        comment_text: commentText,
        commenter_username: commenterUsername,
        is_own_account: isOwnAccount
      });
      setResult(resp.result);
      onExecutionCompleted();
    } catch (err: any) {
      setError(err.message || 'Simulation failed');
    } finally {
      setIsRunning(false);
    }
  };

  const presets = ['PLAYBOOK', 'GUIDE', 'Send me the link!', 'What is the price?', 'Awesome video!'];

  return (
    <div className="modal-overlay">
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: 620,
          background: '#0d1322',
          borderColor: 'rgba(139, 92, 246, 0.4)',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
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
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <PlayCircle size={18} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Instagram Comment Simulator</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Test per-Reel triggers, replies, and DM gates offline without touching live accounts
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-outline" style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Target Reel */}
          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Target Reel</label>
            <select
              value={selectedMediaId}
              onChange={(e) => setSelectedMediaId(e.target.value)}
              className="input-select"
              style={{ marginTop: 6 }}
            >
              {media.map((m) => (
                <option key={m.media_id} value={m.media_id}>
                  {m.caption ? m.caption.slice(0, 55) + '...' : `Reel #${m.media_id.slice(-6)}`}
                </option>
              ))}
            </select>
          </div>

          {/* Commenter Username & Own Account toggle */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Commenter Username</label>
              <input
                type="text"
                value={commenterUsername}
                disabled={isOwnAccount}
                onChange={(e) => setCommenterUsername(e.target.value)}
                className="input-text"
                style={{ marginTop: 6 }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', marginTop: 24 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.8rem' }}>
                <input
                  type="checkbox"
                  checked={isOwnAccount}
                  onChange={(e) => setIsOwnAccount(e.target.checked)}
                />
                <span>Simulate as Account's Own Comment</span>
              </label>
            </div>
          </div>

          {/* Comment Text Input */}
          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Comment Text</label>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="input-text"
              style={{ marginTop: 6 }}
              placeholder="e.g. PLAYBOOK"
            />
            {/* Quick Presets */}
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', alignSelf: 'center' }}>Presets:</span>
              {presets.map((p) => (
                <button
                  key={p}
                  onClick={() => setCommentText(p)}
                  className="btn-outline"
                  style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Simulation Output Card */}
          {result && (
            <div
              className="animate-fade-in"
              style={{
                padding: 16,
                borderRadius: 12,
                background:
                  result.status === 'SUCCESS'
                    ? 'rgba(16, 185, 129, 0.1)'
                    : result.status === 'RULE_NOT_MET'
                    ? 'rgba(148, 163, 184, 0.1)'
                    : 'rgba(244, 63, 94, 0.1)',
                border:
                  result.status === 'SUCCESS'
                    ? '1px solid rgba(16, 185, 129, 0.3)'
                    : result.status === 'RULE_NOT_MET'
                    ? '1px solid rgba(148, 163, 184, 0.3)'
                    : '1px solid rgba(244, 63, 94, 0.3)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {result.status === 'SUCCESS' ? (
                    <CheckCircle2 size={18} color="#34d399" />
                  ) : (
                    <AlertCircle size={18} color="#fb7185" />
                  )}
                  <strong style={{ fontSize: '0.9rem' }}>
                    Outcome: {result.status}
                  </strong>
                </div>
                {result.automation_name && (
                  <span style={{ fontSize: '0.75rem', color: '#a78bfa' }}>
                    Rule: {result.automation_name}
                  </span>
                )}
              </div>

              {result.reason && (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                  {result.reason}
                </p>
              )}

              {result.actions_succeeded && result.actions_succeeded.length > 0 && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  {result.actions_succeeded.map((act: string) => (
                    <span
                      key={act}
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(16, 185, 129, 0.2)',
                        color: '#34d399'
                      }}
                    >
                      ✓ {act}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185', fontSize: '0.85rem' }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 22px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            background: 'rgba(15, 23, 42, 0.8)'
          }}
        >
          <button onClick={onClose} className="btn-secondary">
            Close
          </button>
          <button
            onClick={handleSimulate}
            disabled={isRunning}
            className="btn-primary"
            style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
          >
            {isRunning ? <RefreshCw size={15} className="animate-spin" /> : <PlayCircle size={15} />}
            <span>{isRunning ? 'Simulating...' : 'Simulate Comment Event'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
