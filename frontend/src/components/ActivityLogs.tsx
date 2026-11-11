import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Send,
  Link2,
  Eye,
  X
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

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Search and Filters Header */}
      <div
        className="glass-panel"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16
        }}
      >
        <div style={{ position: 'relative', width: '100%', maxWidth: 360 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
          />
          <input
            type="text"
            placeholder="Search comment or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-text"
            style={{ paddingLeft: 36 }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {['ALL', 'SUCCESS', 'PARTIAL', 'FAILED', 'SKIPPED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={statusFilter === st ? 'btn-primary' : 'btn-outline'}
              style={{ padding: '6px 14px', fontSize: '0.8rem' }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'rgba(0, 0, 0, 0.2)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 16px' }}>Timestamp</th>
                <th style={{ padding: '12px 16px' }}>Target Reel</th>
                <th style={{ padding: '12px 16px' }}>Commenter</th>
                <th style={{ padding: '12px 16px' }}>Comment Text</th>
                <th style={{ padding: '12px 16px' }}>Matched Rule</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px' }}>Actions</th>
                <th style={{ padding: '12px 16px' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 36, textAlign: 'center', color: 'var(--text-dim)' }}>
                    No activity logs found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                    <td style={{ padding: '12px 16px', color: 'var(--text-dim)', fontSize: '0.78rem' }}>
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.78rem', color: '#94a3b8' }}>
                      #{item.media_id.slice(-6)}
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>@{item.commenter_username || 'user'}</td>
                    <td style={{ padding: '12px 16px', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      "{item.comment_text}"
                    </td>
                    <td style={{ padding: '12px 16px', color: '#a78bfa' }}>
                      {item.automation_name || '—'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span className={`badge ${
                        item.status === 'SUCCESS'
                          ? 'badge-active'
                          : item.status === 'PARTIAL'
                          ? 'badge-paused'
                          : item.status === 'SKIPPED'
                          ? 'badge-none'
                          : 'badge-failed'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {item.public_reply_sent && (
                          <span style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: 4, background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' }}>
                            Reply
                          </span>
                        )}
                        {item.dm_sent && (
                          <span style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: 4, background: 'rgba(236, 72, 153, 0.2)', color: '#f472b6' }}>
                            DM
                          </span>
                        )}
                        {item.resource_delivered && (
                          <span style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: 4, background: 'rgba(16, 185, 129, 0.2)', color: '#34d399' }}>
                            Link
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <button
                        onClick={() => setSelectedLog(item)}
                        className="btn-outline"
                        style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                      >
                        <Eye size={13} />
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

      {/* Detail Modal */}
      {selectedLog && (
        <div className="modal-overlay">
          <div
            className="glass-panel animate-fade-in"
            style={{
              width: '100%',
              maxWidth: 580,
              background: '#0d1322',
              borderColor: 'rgba(139, 92, 246, 0.4)',
              padding: 24
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Execution Trace Details</h3>
              <button onClick={() => setSelectedLog(null)} className="btn-outline" style={{ padding: 4 }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--text-muted)' }}>Execution ID:</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{selectedLog.id}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--text-muted)' }}>Target Media ID:</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{selectedLog.media_id}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--text-muted)' }}>Comment ID:</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{selectedLog.comment_id}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--text-muted)' }}>Follower Eligibility:</span>
                <span className="badge badge-active">{selectedLog.eligibility_status}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--text-muted)' }}>Actions Succeeded:</span>
                <span>{selectedLog.actions_succeeded.join(', ') || 'None'}</span>
              </div>

              {selectedLog.error_summary && (
                <div style={{ padding: 12, borderRadius: 8, background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.3)', color: '#fb7185' }}>
                  <strong>Errors:</strong> {selectedLog.error_summary}
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)' }}>RAW COMMENT TEXT</span>
                <div style={{ marginTop: 4, padding: 10, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-mono)' }}>
                  {selectedLog.comment_text}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
