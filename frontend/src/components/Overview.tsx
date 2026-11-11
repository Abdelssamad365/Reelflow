import React from 'react';
import {
  MessageSquare,
  CheckCircle2,
  Send,
  Link2,
  Video,
  Zap,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  PlayCircle
} from 'lucide-react';
import { OverviewMetrics, InstagramAccount, ActivityLogItem } from '../types';

interface OverviewProps {
  metrics: OverviewMetrics | null;
  account: InstagramAccount | null;
  recentActivity: ActivityLogItem[];
  onNavigate: (tab: string) => void;
  onOpenSimulator: () => void;
}

export const Overview: React.FC<OverviewProps> = ({
  metrics,
  account,
  recentActivity,
  onNavigate,
  onOpenSimulator
}) => {
  const cards = [
    {
      title: 'Comments Ingested',
      value: metrics?.comments_received ?? 0,
      icon: MessageSquare,
      color: '#6366f1',
      sub: 'Total incoming webhook events'
    },
    {
      title: 'Trigger Match Rate',
      value: `${metrics?.match_rate_percentage ?? 0}%`,
      icon: TrendingUp,
      color: '#10b981',
      sub: `${metrics?.comments_matched ?? 0} comments matched`
    },
    {
      title: 'Public Replies Sent',
      value: metrics?.public_replies_sent ?? 0,
      icon: CheckCircle2,
      color: '#8b5cf6',
      sub: 'Official comment replies'
    },
    {
      title: 'Direct Messages Sent',
      value: metrics?.dms_sent ?? 0,
      icon: Send,
      color: '#ec4899',
      sub: 'Private Instagram DMs'
    },
    {
      title: 'Resources Delivered',
      value: metrics?.resources_delivered ?? 0,
      icon: Link2,
      color: '#0ea5e9',
      sub: 'PDFs & link attachments'
    },
    {
      title: 'Active Reel Automations',
      value: metrics?.active_automations_count ?? 0,
      icon: Zap,
      color: '#f59e0b',
      sub: `Across ${metrics?.total_reels_count ?? 0} synchronized media`
    },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Account Status / Hero Card */}
      <div
        className="glass-panel"
        style={{
          padding: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 20,
          background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.45) 0%, rgba(15, 23, 42, 0.8) 100%)',
          borderColor: 'rgba(139, 92, 246, 0.25)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 18px rgba(139, 92, 246, 0.4)'
            }}
          >
            <ShieldCheck size={28} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {account ? `@${account.username}` : 'Instagram Account'}
              </h2>
              <span className="badge badge-active">Official Meta API</span>
              <span className="badge badge-none" style={{ borderColor: 'rgba(99, 102, 241, 0.3)', color: '#818cf8' }}>
                Offline Simulator Ready
              </span>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: 4 }}>
              Per-Reel keyword matching, public replies, and DM resource delivery are currently live and processing events.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={onOpenSimulator} className="btn-secondary">
            <PlayCircle size={16} color="#a78bfa" />
            <span>Test Comment Simulator</span>
          </button>
          <button onClick={() => onNavigate('reels')} className="btn-primary">
            <Video size={16} />
            <span>Manage Reels</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={i} className="glass-panel" style={{ padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>{c.title}</span>
                <div style={{ width: 34, height: 34, borderRadius: 8, background: `${c.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={c.color} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
                  {c.value}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: 4 }}>{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Activity Table Preview */}
      <div className="glass-panel" style={{ padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Recent Executions</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Real-time comment-to-DM triggers and outcomes</p>
          </div>
          <button onClick={() => onNavigate('activity')} className="btn-outline">
            View All Logs
            <ArrowRight size={14} />
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '0.875rem' }}>No comments recorded yet.</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: 4 }}>
              Click <strong>Test Comment Simulator</strong> above to simulate a live Instagram comment and see instant results.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 12px' }}>Timestamp</th>
                  <th style={{ padding: '10px 12px' }}>Commenter</th>
                  <th style={{ padding: '10px 12px' }}>Comment Text</th>
                  <th style={{ padding: '10px 12px' }}>Rule</th>
                  <th style={{ padding: '10px 12px' }}>Status</th>
                  <th style={{ padding: '10px 12px' }}>Deliveries</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.slice(0, 5).map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                    <td style={{ padding: '12px', color: 'var(--text-dim)', fontSize: '0.75rem' }}>
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td style={{ padding: '12px', fontWeight: 600 }}>@{item.commenter_username || 'user'}</td>
                    <td style={{ padding: '12px', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      "{item.comment_text}"
                    </td>
                    <td style={{ padding: '12px', color: '#a78bfa' }}>{item.automation_name || '—'}</td>
                    <td style={{ padding: '12px' }}>
                      <span className={`badge ${item.status === 'SUCCESS' ? 'badge-active' : item.status === 'PARTIAL' ? 'badge-paused' : 'badge-failed'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px' }}>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
