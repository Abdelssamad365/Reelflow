import React, { useState } from 'react';
import {
  Search,
  MessageCircle,
  Zap,
  Play,
  PlayCircle,
  ExternalLink,
  Plus
} from 'lucide-react';
import { MediaItem } from '../types';

interface ReelGalleryProps {
  media: MediaItem[];
  onConfigureAutomation: (media: MediaItem) => void;
  onOpenSimulator: (mediaId: string) => void;
}

export const ReelGallery: React.FC<ReelGalleryProps> = ({
  media,
  onConfigureAutomation,
  onOpenSimulator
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

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 260 }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: 380 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
            />
            <input
              type="text"
              placeholder="Search Reel captions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-text"
              style={{ paddingLeft: 36 }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {['ALL', 'ACTIVE', 'PAUSED', 'NONE'].map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={statusFilter === filter ? 'btn-primary' : 'btn-outline'}
              style={{ padding: '6px 14px', fontSize: '0.8rem' }}
            >
              {filter === 'ALL' ? 'All Media' : filter === 'NONE' ? 'Unconfigured' : filter}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Reels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 20 }}>
        {filteredMedia.map((item) => {
          const hasAuto = item.automation_status === 'ACTIVE' || item.automation_status === 'PAUSED';

          return (
            <div
              key={item.id}
              className="glass-panel"
              style={{
                borderRadius: 16,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transition: 'all 0.25s ease'
              }}
            >
              {/* Media Thumbnail Container */}
              <div style={{ position: 'relative', height: 210, width: '100%', background: '#1e293b', overflow: 'hidden' }}>
                {item.thumbnail_url ? (
                  <img
                    src={item.thumbnail_url}
                    alt="Reel thumbnail"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(30, 41, 59, 0.6)' }}>
                    <Play size={40} color="#64748b" />
                  </div>
                )}

                {/* Top Badges */}
                <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
                  <span
                    style={{
                      background: 'rgba(0, 0, 0, 0.75)',
                      backdropFilter: 'blur(6px)',
                      color: '#ffffff',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 6,
                      textTransform: 'uppercase'
                    }}
                  >
                    {item.media_product_type || item.media_type}
                  </span>
                </div>

                <div style={{ position: 'absolute', top: 12, right: 12 }}>
                  <span className={`badge ${
                    item.automation_status === 'ACTIVE'
                      ? 'badge-active'
                      : item.automation_status === 'PAUSED'
                      ? 'badge-paused'
                      : 'badge-none'
                  }`}>
                    {item.automation_status === 'NONE' ? 'No Rule' : item.automation_status}
                  </span>
                </div>

                {/* Bottom Comments Count */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    left: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    background: 'rgba(0, 0, 0, 0.7)',
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: '0.75rem',
                    color: '#f8fafc'
                  }}
                >
                  <MessageCircle size={13} color="#94a3b8" />
                  <span>{item.comments_count} comments</span>
                </div>

                {item.permalink && (
                  <a
                    href={item.permalink}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      position: 'absolute',
                      bottom: 10,
                      right: 12,
                      background: 'rgba(0, 0, 0, 0.7)',
                      padding: 6,
                      borderRadius: 6,
                      color: '#94a3b8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="View on Instagram"
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>

              {/* Card Body */}
              <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', gap: 14 }}>
                <p
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    lineHeight: '1.45',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {item.caption || 'No caption provided.'}
                </p>

                {/* Actions Footer */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: 12 }}>
                  <button
                    onClick={() => onConfigureAutomation(item)}
                    className={hasAuto ? 'btn-secondary' : 'btn-primary'}
                    style={{ flex: 1, padding: '8px 12px', fontSize: '0.82rem' }}
                  >
                    {hasAuto ? <Zap size={14} color="#a78bfa" /> : <Plus size={14} />}
                    <span>{hasAuto ? 'Edit Automation' : 'Create Automation'}</span>
                  </button>

                  <button
                    onClick={() => onOpenSimulator(item.media_id)}
                    className="btn-outline"
                    style={{ padding: '8px 10px' }}
                    title="Test comment on this Reel"
                  >
                    <PlayCircle size={15} color="#34d399" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
