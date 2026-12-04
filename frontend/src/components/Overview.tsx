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
import { OverviewMetrics, InstagramAccount, ActivityLogItem, WebhookStatus, LockStatus } from '../types';
import { InstagramIcon } from './InstagramIcon';

interface OverviewProps {
  metrics: OverviewMetrics | null;
  account: InstagramAccount | null;
  webhookStatus?: WebhookStatus | null;
  lockStatus?: LockStatus | null;
  recentActivity: ActivityLogItem[];
  onNavigate: (tab: string) => void;
  onOpenSimulator: () => void;
  onOpenSettings?: (step?: 1 | 2 | 3) => void;
}

export const Overview: React.FC<OverviewProps> = ({
  metrics,
  account,
  webhookStatus,
  lockStatus,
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
  const linkClicks = metrics?.link_clicks ?? 0;

  const cards = [
    {
      title: 'Comments Ingested',
      value: commentsReceived,
      icon: MessageSquare,
      accent: false,
      sub: 'Webhook events processed'
    },
    {
      title: 'Trigger Match Rate',
      value: `${metrics?.match_rate_percentage ?? 0}%`,
      icon: TrendingUp,
      accent: true,
      sub: `${commentsMatched} matched rules`
    },
    {
      title: 'Public Replies',
      value: publicReplies,
      icon: CheckCircle2,
      accent: false,
      sub: 'Thread responses sent'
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
      sub: `${linkClicks} link clicks`
    },
    {
      title: 'Active Automations',
      value: metrics?.active_automations_count ?? 0,
      icon: Zap,
      accent: false,
      sub: `Across ${metrics?.total_reels_count ?? 0} synced Reels`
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
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Executive System Status Banner */}
      <div
        className="surface-card"
        style={{
          padding: '20px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 18,
          background: 'linear-gradient(180deg, rgba(24, 24, 28, 0.9) 0%, rgba(17, 17, 20, 0.95) 100%)',
          borderColor: 'var(--border-default)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: 'var(--brand-subtle)',
              border: '1px solid var(--brand-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <ShieldCheck size={21} color="#60a5fa" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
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
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Per-Reel keyword evaluation, public thread replies, and compliant DM resource delivery are operational.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!account && onOpenSettings && (
            <button onClick={() => onOpenSettings(1)} className="btn-accent">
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

      {/* Live Setup & Readiness Checklist */}
      {(() => {
        const expDays = account?.token_expires_at
          ? Math.floor((new Date(account.token_expires_at).getTime() - Date.now()) / (1000 * 3600 * 24))
          : 0;
        const isLongLived = !!account && expDays >= 2;
        const isWebhookVerified = !!webhookStatus?.webhook_verified_at;
        const isLocked = !!lockStatus?.password_configured;

        const checklist = [
          {
            label: '1. Account Connected',
            sub: account ? `@${account.username}` : 'Click to run Setup Wizard',
            done: !!account,
            step: 1 as const
          },
          {
            label: '2. 60-Day Token Active',
            sub: isLongLived ? `${expDays} days remaining` : account ? 'Short-lived (~1h) — Upgrade now' : 'Requires App ID & Secret',
            done: isLongLived,
            step: 2 as const
          },
          {
            label: '3. Webhook Subscribed',
            sub: isWebhookVerified ? 'Verified by Meta' : 'Copy /api/webhooks/instagram',
            done: isWebhookVerified,
            step: 3 as const
          },
          {
            label: '4. Dashboard Locked',
            sub: isLocked ? 'Password protected' : 'Click to set admin password',
            done: isLocked,
            step: 3 as const
          }
        ];

        return (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 10
            }}
          >
            {checklist.map((item, idx) => (
              <div
                key={idx}
                onClick={() => onOpenSettings && onOpenSettings(item.step)}
                className="surface-card"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  cursor: 'pointer',
                  borderColor: item.done ? 'rgba(16, 185, 129, 0.25)' : 'var(--border-subtle)',
                  background: item.done ? 'rgba(16, 185, 129, 0.04)' : 'rgba(255, 255, 255, 0.015)'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: '0.71rem', color: item.done ? '#34d399' : 'var(--text-tertiary)', marginTop: 2 }}>
                    {item.sub}
                  </div>
                </div>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: item.done ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.15)',
                    color: item.done ? '#34d399' : '#fbbf24',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    flexShrink: 0
                  }}
                >
                  {item.done ? '✓' : '!'}
                </span>
              </div>
            ))}
          </div>
        );
      })()}

      {/* 6-Column Aligned KPI Telemetry Grid */}
      <div className="kpi-bento-grid">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={i}
              className="surface-card"
              style={{
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                borderColor: c.accent ? 'var(--brand-border)' : 'var(--border-subtle)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.title}
                </span>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 7,
                    background: c.accent ? 'var(--brand-subtle)' : 'rgba(255, 255, 255, 0.035)',
                    border: `1px solid ${c.accent ? 'var(--brand-border)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Icon size={14} color={c.accent ? '#60a5fa' : '#a1a1aa'} />
                </div>
              </div>
              <div>
                <div
                  className="tabular-nums"
                  style={{
                    fontSize: '1.65rem',
                    fontWeight: 700,
                    letterSpacing: '-0.03em',
                    color: 'var(--text-primary)',
                    lineHeight: 1.1,
                    fontFamily: 'var(--font-display)'
                  }}
                >
                  {c.value}
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-tertiary)', marginTop: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 5-Column Pipeline Conversion Funnel Strip */}
      <div className="surface-card" style={{ padding: '16px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={15} color="#60a5fa" />
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Automation Conversion Pipeline
            </span>
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
            END-TO-END TELEMETRY
          </span>
        </div>

        <div className="funnel-grid">
          {funnelSteps.map((step, idx) => (
            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {idx + 1}. {step.label}
                </span>
                <span className="tabular-nums" style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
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
            padding: '16px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 600 }}>Recent Execution Telemetry</h2>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
              Latest incoming comment triggers and automated dispatch outcomes
            </p>
          </div>
          <button onClick={() => onNavigate('activity')} className="btn-outline">
            <span>View Full Log</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 24px', color: 'var(--text-secondary)' }}>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              No comment executions recorded yet
            </p>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)', marginTop: 4, maxWidth: 420, marginInline: 'auto' }}>
              Launch the offline <strong>Event Simulator</strong> to test keyword matching, public replies, and DM delivery against your rules.
            </p>
          </div>
        ) : (
          <div>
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
                    <td className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-tertiary)' }}>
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
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>No actions</span>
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
