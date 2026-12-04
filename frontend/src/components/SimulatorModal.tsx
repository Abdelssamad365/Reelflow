import React, { useState } from 'react';
import {
  X,
  Terminal,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Play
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

  const handleSimulate = async () => {
    if (!selectedMediaId) {
      setError('Please select a target Reel');
      return;
    }
    if (!commentText.trim()) {
      setError('Please enter a comment payload');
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

  const handleGateTap = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const resp = await api.simulateGateTap(result.execution_id);
      if (!resp.success) throw new Error(resp.result.error || resp.result.reason || 'Link delivery failed');
      setResult({ ...result, awaiting_gate_tap: false, actions_succeeded: [...result.actions_succeeded, 'RESOURCE_DELIVERY'] });
      onExecutionCompleted();
    } catch (err: any) {
      setError(err.message || 'Link delivery failed');
    } finally {
      setIsRunning(false);
    }
  };

  const presets = ['PLAYBOOK', 'GUIDE', 'Send me the link!', 'What is the price?', 'Awesome video!'];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-surface animate-fade-in"
        style={{ width: '100%', maxWidth: 620 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'var(--brand-subtle)',
                border: '1px solid var(--brand-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Terminal size={16} color="#60a5fa" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700 }}>Webhook Comment Event Simulator</h3>
              <p style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)' }}>
                Dispatch synthetic Instagram comment events to validate rule matching offline
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-icon" title="Close Simulator">
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Target Reel */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Target Media Item
            </label>
            <select
              value={selectedMediaId}
              onChange={(e) => setSelectedMediaId(e.target.value)}
              className="input-select"
            >
              {media.map((m) => (
                <option key={m.media_id} value={m.media_id}>
                  {m.caption ? m.caption.slice(0, 58) + '...' : `Reel #${m.media_id.slice(-6)}`}
                </option>
              ))}
            </select>
          </div>

          {/* Commenter Handle & Self-Comment Switch */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                Simulated Author Handle
              </label>
              <input
                type="text"
                value={commenterUsername}
                disabled={isOwnAccount}
                onChange={(e) => setCommenterUsername(e.target.value)}
                className="input-text"
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
              />
            </div>

            <div
              style={{
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 12px',
                borderRadius: 8,
                background: '#0c0c0f',
                border: '1px solid var(--border-default)'
              }}
            >
              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                Simulate as Owner
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isOwnAccount}
                onClick={() => setIsOwnAccount(!isOwnAccount)}
                className={`toggle-switch ${isOwnAccount ? 'checked' : ''}`}
              >
                <span className="toggle-thumb" />
              </button>
            </div>
          </div>

          {/* Comment Payload */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
              Comment Text Payload
            </label>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="input-text"
              placeholder="e.g. PLAYBOOK"
            />
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>Quick payloads:</span>
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCommentText(p)}
                  className="mono-chip"
                  style={{ cursor: 'pointer' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Simulation Diagnostic Output */}
          {result && (
            <div
              className="animate-fade-in"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background:
                  result.status === 'SUCCESS'
                    ? 'var(--status-success-bg)'
                    : result.status === 'RULE_NOT_MET'
                    ? '#0c0c0f'
                    : 'var(--status-danger-bg)',
                border:
                  result.status === 'SUCCESS'
                    ? '1px solid var(--status-success-border)'
                    : result.status === 'RULE_NOT_MET'
                    ? '1px solid var(--border-default)'
                    : '1px solid var(--status-danger-border)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {result.status === 'SUCCESS' ? (
                    <CheckCircle2 size={15} color="var(--status-success-text)" />
                  ) : (
                    <AlertCircle size={15} color="var(--text-secondary)" />
                  )}
                  <strong style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>
                    OUTCOME: {result.status}
                  </strong>
                </div>
                {result.automation_name && (
                  <span className="mono-chip">{result.automation_name}</span>
                )}
              </div>

              {result.reason && (
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  {result.reason}
                </p>
              )}

              {result.actions_succeeded && result.actions_succeeded.length > 0 && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  {result.actions_succeeded.map((act: string) => (
                    <span key={act} className="badge badge-active">
                      ✓ {act}
                    </span>
                  ))}
                </div>
              )}

              {result.awaiting_gate_tap && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Follow-gate DM sent. The links go out when the commenter taps the button.
                  </span>
                  <button onClick={handleGateTap} disabled={isRunning} className="btn-outline">
                    Simulate “I've followed” tap
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--status-danger-bg)',
                border: '1px solid var(--status-danger-border)',
                color: 'var(--status-danger-text)',
                fontSize: '0.76rem'
              }}
            >
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
            LOCAL SANDBOX MODE
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={onClose} className="btn-outline">
              Close
            </button>
            <button
              onClick={handleSimulate}
              disabled={isRunning}
              className="btn-primary"
            >
              {isRunning ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
              <span>{isRunning ? 'Executing...' : 'Dispatch Event'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
