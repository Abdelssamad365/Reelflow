import React, { useState } from 'react';
import {
  Search,
  MessageCircle,
  Zap,
  Play,
  Terminal,
  ExternalLink,
  Plus,
  Film
} from 'lucide-react';
import { MediaItem, InstagramAccount } from '../types';
import { InstagramIcon } from './InstagramIcon';

interface ReelGalleryProps {
  media: MediaItem[];
  account?: InstagramAccount | null;
  onConfigureAutomation: (media: MediaItem) => void;
  onOpenSimulator: (mediaId: string) => void;
  onOpenSettings?: () => void;
}

export const ReelGallery: React.FC<ReelGalleryProps> = ({
  media,
  account,
  onConfigureAutomation,
  onOpenSimulator,
  onOpenSettings
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredMedia = media.filter((m) => {
    const matchesSearch = !search || (m.caption && m.caption.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'NONE' && m.automation_status === 'NONE') ||
      m.automation_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filters = [
    { id: 'ALL', label: 'All Media' },
    { id: 'ACTIVE', label: 'Active' },
    { id: 'PAUSED', label: 'Paused' },
    { id: 'NONE', label: 'Unconfigured' },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Unified Filter & Search Toolbar */}
      <div
        className="surface-card"
        style={{
          padding: '14px 18px',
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
              placeholder="Filter Reels by caption or keyword..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-text"
              style={{ paddingLeft: 34, paddingBlock: 7 }}
            />
          </div>
          <span className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)' }}>
            {filteredMedia.length} of {media.length} items
          </span>
        </div>

        <div className="segmented-control">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`segmented-item ${statusFilter === f.id ? 'active' : ''}`}
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Media Cards Grid */}
      {filteredMedia.length === 0 ? (
        <div className="surface-card" style={{ padding: 48, textAlign: 'center' }}>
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
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>No Instagram Account Connected</h3>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', maxWidth: 440, margin: '6px auto 20px' }}>
                Connect your Instagram Professional account to automatically sync your Reels and configure automated comment triggers.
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
                  <span>Connect Instagram Account</span>
                </button>
              )}
            </>
          ) : (
            <>
              <Film size={28} color="var(--text-tertiary)" style={{ marginBottom: 10 }} />
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>No matching media found</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
                Try adjusting your search query or status filter.
              </p>
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 18 }}>
          {filteredMedia.map((item) => {
            const hasAuto = item.automation_status === 'ACTIVE' || item.automation_status === 'PAUSED';

            return (
              <div
                key={item.id}
                className="surface-card-interactive"
                style={{
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                {/* Media Preview Header */}
                <div style={{ position: 'relative', height: 200, width: '100%', background: '#0c0c0f', overflow: 'hidden', borderBottom: '1px solid var(--border-subtle)' }}>
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt="Reel thumbnail"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.92 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'radial-gradient(circle at center, #18181c 0%, #0c0c0f 100%)'
                      }}
                    >
                      <Play size={32} color="var(--text-tertiary)" />
                    </div>
                  )}

                  {/* Bottom Scrim Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(180deg, rgba(9,9,11,0.45) 0%, transparent 35%, transparent 55%, rgba(9,9,11,0.88) 100%)',
                      pointerEvents: 'none'
                    }}
                  />

                  {/* Top Left: Media Type */}
                  <div style={{ position: 'absolute', top: 11, left: 12, display: 'flex', gap: 6 }}>
                    <span
                      style={{
                        background: 'rgba(9, 9, 11, 0.78)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        color: 'var(--text-secondary)',
                        fontSize: '0.66rem',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: 5,
                        textTransform: 'uppercase'
                      }}
                    >
                      {item.media_product_type || item.media_type}
                    </span>
                  </div>

                  {/* Top Right: Automation Status */}
                  <div style={{ position: 'absolute', top: 11, right: 12 }}>
                    <span
                      className={`badge ${
                        item.automation_status === 'ACTIVE'
                          ? 'badge-active'
                          : item.automation_status === 'PAUSED'
                          ? 'badge-paused'
                          : 'badge-none'
                      }`}
                      style={{ backdropFilter: 'blur(8px)' }}
                    >
                      {item.automation_status === 'ACTIVE' && <span className="status-dot online" style={{ width: 5, height: 5 }} />}
                      {item.automation_status === 'NONE' ? 'Unconfigured' : item.automation_status}
                    </span>
                  </div>

                  {/* Bottom Left: Comments Metric */}
                  <div
                    className="tabular-nums"
                    style={{
                      position: 'absolute',
                      bottom: 10,
                      left: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      color: 'var(--text-primary)'
                    }}
                  >
                    <MessageCircle size={13} color="var(--text-secondary)" />
                    <span>{item.comments_count} comments</span>
                  </div>

                  {/* Bottom Right: Permalink */}
                  {item.permalink && (
                    <a
                      href={item.permalink}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        position: 'absolute',
                        bottom: 9,
                        right: 12,
                        background: 'rgba(24, 24, 28, 0.8)',
                        border: '1px solid var(--border-default)',
                        padding: 5,
                        borderRadius: 6,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Open on Instagram"
                    >
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                {/* Card Body */}
                <div style={{ padding: '15px 16px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', gap: 14 }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)', marginBottom: 4 }}>
                      ID #{item.media_id.slice(-8)}
                    </div>
                    <p
                      style={{
                        fontSize: '0.825rem',
                        color: 'var(--text-secondary)',
                        lineHeight: '1.45',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {item.caption || 'No caption provided.'}
                    </p>
                  </div>

                  {/* Card Footer Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <button
                      onClick={() => onConfigureAutomation(item)}
                      className={hasAuto ? 'btn-secondary' : 'btn-primary'}
                      style={{ flex: 1, padding: '7px 12px' }}
                    >
                      {hasAuto ? <Zap size={13} color="#60a5fa" /> : <Plus size={14} />}
                      <span>{hasAuto ? 'Configure Rule' : 'Attach Automation'}</span>
                    </button>

                    <button
                      onClick={() => onOpenSimulator(item.media_id)}
                      className="btn-outline"
                      style={{ padding: '7px 9px' }}
                      title="Simulate comment event on this Reel"
                    >
                      <Terminal size={14} color="var(--text-secondary)" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
