import React, { useState } from 'react';
import {
  Search,
  Eye,
  X,
  RefreshCw,
  Terminal,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { ActivityLogItem } from '../types';

interface ActivityLogsProps {
  logs: ActivityLogItem[];
  onRefresh: () => void;
}

export const ActivityLogs: React.FC<ActivityLogsProps> = ({ logs, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const filtered = logs.filter((item) => {
    const matchesSearch =
      !search ||
      item.comment_text.toLowerCase().includes(search.toLowerCase()) ||
      (item.commenter_username && item.commenter_username.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const statuses = ['ALL', 'SUCCESS', 'PARTIAL', 'FAILED', 'SKIPPED'];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Telemetry Filter Toolbar */}
      <div
        className="surface-card"
        style={{
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 260 }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: 360 }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
            />
            <input
              type="text"
              placeholder="Filter logs by username or comment text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-text"
              style={{ paddingLeft: 34 }}
            />
          </div>
          <span className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            {filtered.length} events
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented-control">
            {statuses.map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`segmented-item ${statusFilter === st ? 'active' : ''}`}
              >
                {st}
              </button>
            ))}
          </div>

          <button onClick={onRefresh} className="btn-outline" style={{ height: 36 }} title="Refresh execution logs">
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Telemetry Data Table */}
      <div className="surface-card" style={{ overflow: 'hidden' }}>
        <div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Media Target</th>
                <th>Commenter</th>
                <th>Comment Payload</th>
                <th>Matched Rule</th>
                <th>Status</th>
                <th>Dispatched Stages</th>
                <th style={{ textAlign: 'right' }}>Trace</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 48, textAlign: 'center', color: 'var(--text-tertiary)' }}>
                    No execution events match the active filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      #{item.media_id.slice(-6)}
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      @{item.commenter_username || 'user'}
                    </td>
                    <td style={{ maxWidth: 230, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      "{item.comment_text}"
                    </td>
                    <td>
                      {item.automation_name ? (
                        <span className="mono-chip">{item.automation_name}</span>
                      ) : (
                        <span style={{ color: 'var(--text-tertiary)' }}>—</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.status === 'SUCCESS'
                            ? 'badge-active'
                            : item.status === 'PARTIAL'
                            ? 'badge-paused'
                            : item.status === 'SKIPPED'
                            ? 'badge-none'
                            : 'badge-failed'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {item.public_reply_sent && <span className="pipeline-pill enabled">Reply</span>}
                        {item.dm_sent && <span className="pipeline-pill enabled">DM</span>}
                        {item.resource_delivered && (
                          <span
                            className="pipeline-pill"
                            style={{
                              background: 'var(--status-success-bg)',
                              color: 'var(--status-success-text)',
                              borderColor: 'var(--status-success-border)'
                            }}
                          >
                            Link
                          </span>
                        )}
                        {!item.public_reply_sent && !item.dm_sent && !item.resource_delivered && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>—</span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => setSelectedLog(item)}
                        className="btn-outline"
                        style={{ height: 28, padding: '0 9px', fontSize: '0.73rem' }}
                      >
                        <Eye size={12} />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Execution Trace Inspector Popup Card */}
      {selectedLog && (
        <div className="modal-overlay" onClick={() => setSelectedLog(null)}>
          <div
            className="modal-surface animate-fade-in"
            style={{ width: '100%', maxWidth: 600 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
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
                  <Terminal size={15} color="#60a5fa" />
                </div>
                <div>
                  <h3 style={{ fontSize: '0.96rem', fontWeight: 700 }}>Execution Trace Inspector</h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                    TRACE #{selectedLog.id.slice(0, 12)}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedLog(null)} className="btn-icon" title="Close Inspector">
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ fontSize: '0.8125rem' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: '#0c0c0f',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Execution ID
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-primary)', marginTop: 3 }}>
                    {selectedLog.id}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Target Media ID
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-primary)', marginTop: 3 }}>
                    {selectedLog.media_id}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Comment ID
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                    {selectedLog.comment_id}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Follower Gate Status
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span className="badge badge-brand">{selectedLog.eligibility_status}</span>
                  </div>
                </div>
              </div>

              {/* Actions Succeeded */}
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Completed Pipeline Steps
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {selectedLog.actions_succeeded.length > 0 ? (
                    selectedLog.actions_succeeded.map((act, idx) => (
                      <span key={idx} className="badge badge-active">
                        <CheckCircle2 size={12} />
                        {act}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)' }}>No pipeline actions executed</span>
                  )}
                </div>
              </div>

              {selectedLog.error_summary && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--status-danger-bg)',
                    border: '1px solid var(--status-danger-border)',
                    color: 'var(--status-danger-text)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    fontSize: '0.78rem'
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Diagnostic Error:</strong> {selectedLog.error_summary}
                  </div>
                </div>
              )}

              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Raw Webhook Comment Payload
                </div>
                <div
                  style={{
                    padding: '11px 14px',
                    borderRadius: 8,
                    background: '#09090b',
                    border: '1px solid var(--border-default)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.76rem',
                    color: 'var(--text-primary)'
                  }}
                >
                  @{selectedLog.commenter_username || 'user'}: "{selectedLog.comment_text}"
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                WEBHOOK TELEMETRY RECORD
              </span>
              <button onClick={() => setSelectedLog(null)} className="btn-secondary">
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
