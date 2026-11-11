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
  Terminal,
  Activity
} from 'lucide-react';
import { OverviewMetrics, InstagramAccount, ActivityLogItem } from '../types';
import { InstagramIcon } from './InstagramIcon';

interface OverviewProps {
  metrics: OverviewMetrics | null;
  account: InstagramAccount | null;
  recentActivity: ActivityLogItem[];
  onNavigate: (tab: string) => void;
  onOpenSimulator: () => void;
  onOpenSettings?: () => void;
}

export const Overview: React.FC<OverviewProps> = ({
  metrics,
  account,
  recentActivity,
  onNavigate,
  onOpenSimulator,
  onOpenSettings
}) => {
  const commentsReceived = metrics?.comments_received ?? 0;
  const commentsMatched = metrics?.comments_matched ?? 0;
  const publicReplies = metrics?.public_replies_sent ?? 0;
  const dmsSent = metrics?.dms_sent ?? 0;
  const resourcesDelivered = metrics?.resources_delivered ?? 0;

  const cards = [
    {
      title: 'Comments Ingested',
      value: commentsReceived,
      icon: MessageSquare,
      accent: false,
      sub: 'Total webhook events processed'
    },
    {
      title: 'Trigger Match Rate',
      value: `${metrics?.match_rate_percentage ?? 0}%`,
      icon: TrendingUp,
      accent: true,
      sub: `${commentsMatched} comments matched rules`
    },
    {
      title: 'Public Replies',
      value: publicReplies,
      icon: CheckCircle2,
      accent: false,
      sub: 'Automated thread responses'
    },
    {
      title: 'Direct Messages',
      value: dmsSent,
      icon: Send,
      accent: false,
      sub: 'Private inbox dispatches'
    },
    {
      title: 'Resources Delivered',
      value: resourcesDelivered,
      icon: Link2,
      accent: false,
      sub: 'Verified link & PDF conversions'
    },
    {
      title: 'Active Automations',
      value: metrics?.active_automations_count ?? 0,
      icon: Zap,
      accent: false,
      sub: `Across ${metrics?.total_reels_count ?? 0} synced media items`
    },
  ];

  const baseCount = Math.max(commentsReceived, 1);
  const funnelSteps = [
    { label: 'Webhook Ingest', count: commentsReceived, pct: 100 },
    { label: 'Keyword Matched', count: commentsMatched, pct: Math.min(100, Math.round((commentsMatched / baseCount) * 100)) },
    { label: 'Public Reply', count: publicReplies, pct: Math.min(100, Math.round((publicReplies / baseCount) * 100)) },
    { label: 'Private DM Sent', count: dmsSent, pct: Math.min(100, Math.round((dmsSent / baseCount) * 100)) },
    { label: 'Asset Delivered', count: resourcesDelivered, pct: Math.min(100, Math.round((resourcesDelivered / baseCount) * 100)) },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Executive System Status Banner */}
      <div
        className="surface-card"
        style={{
          padding: '22px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 20,
          background: 'linear-gradient(180deg, rgba(24, 24, 28, 0.9) 0%, rgba(17, 17, 20, 0.95) 100%)',
          borderColor: 'var(--border-default)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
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
              flexShrink: 0
            }}
          >
            <ShieldCheck size={22} color="#60a5fa" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {account ? `@${account.username}` : 'Instagram Business Engine'}
              </h1>
              <span className="badge badge-active">
                <span className="status-dot online" />
                Meta Graph API v21.0
              </span>
              <span className="badge badge-brand">
                Webhook Listener Active
              </span>
            </div>
            <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Per-Reel keyword evaluation, public thread replies, and compliant DM resource delivery are operational.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {!account && onOpenSettings && (
            <button
              onClick={onOpenSettings}
              style={{
                padding: '7px 14px',
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 7,
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)'
              }}
            >
              <InstagramIcon size={14} color="#ffffff" />
              <span>Connect Instagram</span>
            </button>
          )}
          <button onClick={onOpenSimulator} className="btn-secondary">
            <Terminal size={14} color="#60a5fa" />
            <span>Run Event Simulator</span>
          </button>
          <button onClick={() => onNavigate('reels')} className="btn-primary">
            <Video size={14} />
            <span>Configure Media</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* KPI Telemetry Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))', gap: 14 }}>
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={i}
              className="surface-card"
              style={{
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                borderColor: c.accent ? 'var(--brand-border)' : 'var(--border-subtle)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {c.title}
                </span>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 7,
                    background: c.accent ? 'var(--brand-subtle)' : 'rgba(255, 255, 255, 0.035)',
                    border: `1px solid ${c.accent ? 'var(--brand-border)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Icon size={15} color={c.accent ? '#60a5fa' : '#a1a1aa'} />
                </div>
              </div>
              <div>
                <div
                  className="tabular-nums"
                  style={{
                    fontSize: '1.8rem',
                    fontWeight: 700,
                    letterSpacing: '-0.03em',
                    color: 'var(--text-primary)',
                    lineHeight: 1.15,
                    fontFamily: 'var(--font-display)'
                  }}
                >
                  {c.value}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: 6 }}>
                  {c.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pipeline Conversion Funnel Strip */}
      <div className="surface-card" style={{ padding: '18px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={15} color="#60a5fa" />
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Automation Conversion Pipeline
            </span>
          </div>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
            END-TO-END TELEMETRY
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16 }}>
          {funnelSteps.map((step, idx) => (
            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {idx + 1}. {step.label}
                </span>
                <span className="tabular-nums" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                  {step.count}
                </span>
              </div>
              <div style={{ height: 5, width: '100%', background: 'rgba(255, 255, 255, 0.05)', borderRadius: 999, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${commentsReceived > 0 ? Math.max(step.pct, 4) : 0}%`,
                    background: idx === funnelSteps.length - 1 ? 'var(--status-success)' : 'var(--brand-primary)',
                    borderRadius: 999,
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Executions Table */}
      <div className="surface-card" style={{ overflow: 'hidden' }}>
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <h2 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Recent Execution Telemetry</h2>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
              Latest incoming comment triggers and automated dispatch outcomes
            </p>
          </div>
          <button onClick={() => onNavigate('activity')} className="btn-outline">
            <span>View Full Log</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 24px', color: 'var(--text-secondary)' }}>
            <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)' }}>
              No comment executions recorded yet
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4, maxWidth: 420, marginInline: 'auto' }}>
              Launch the offline <strong>Event Simulator</strong> to test keyword matching, public replies, and DM delivery against your rules.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Commenter</th>
                  <th>Comment Payload</th>
                  <th>Matched Rule</th>
                  <th>Status</th>
                  <th>Dispatched Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.slice(0, 6).map((item) => (
                  <tr key={item.id}>
                    <td className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      @{item.commenter_username || 'user'}
                    </td>
                    <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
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
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {item.public_reply_sent && (
                          <span className="pipeline-pill enabled">Reply</span>
                        )}
                        {item.dm_sent && (
                          <span className="pipeline-pill enabled">Direct Msg</span>
                        )}
                        {item.resource_delivered && (
                          <span
                            className="pipeline-pill"
                            style={{
                              background: 'var(--status-success-bg)',
                              color: 'var(--status-success-text)',
                              borderColor: 'var(--status-success-border)'
                            }}
                          >
                            Asset Link
                          </span>
                        )}
                        {!item.public_reply_sent && !item.dm_sent && !item.resource_delivered && (
                          <span style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)' }}>No actions</span>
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
