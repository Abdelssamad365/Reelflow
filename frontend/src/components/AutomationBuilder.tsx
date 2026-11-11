import React, { useState } from 'react';
import {
  X,
  Check,
  Zap,
  MessageSquare,
  Send,
  ShieldCheck,
  Link2,
  ChevronRight,
  ChevronLeft,
  Info,
  Sliders
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { Automation, MediaItem, Resource } from '../types';

interface AutomationBuilderProps {
  initialData?: Automation | null;
  targetMedia?: MediaItem | null;
  allMedia: MediaItem[];
  onSave: (data: Partial<Automation>) => void;
  onClose: () => void;
}

export const AutomationBuilder: React.FC<AutomationBuilderProps> = ({
  initialData,
  targetMedia,
  allMedia,
  onSave,
  onClose
}) => {
  const [step, setStep] = useState(1);

  // Form State
  const [name, setName] = useState(
    initialData?.name || (targetMedia ? `Rule for Reel #${targetMedia.media_id.slice(-6)}` : 'New Reel Campaign')
  );
  const [mediaId, setMediaId] = useState(initialData?.media_id || targetMedia?.media_id || '');
  const [triggerType, setTriggerType] = useState<any>(initialData?.trigger_type || 'CONTAINS_ANY');
  const [rawKeywords, setRawKeywords] = useState((initialData?.keywords || ['PLAYBOOK', 'GUIDE']).join(', '));
  const [excludeOwnComments, setExcludeOwnComments] = useState(initialData?.exclude_own_comments ?? true);
  const [excludeDuplicates, setExcludeDuplicates] = useState(initialData?.exclude_duplicate_commenters ?? true);

  // Public Reply State
  const [publicReplyEnabled, setPublicReplyEnabled] = useState(initialData?.public_reply_enabled ?? true);
  const [publicReplyText, setPublicReplyText] = useState(
    initialData?.public_reply_templates?.[0] || 'Thanks @{{commenter_name}}! Check your DMs for the free playbook! 📥'
  );

  // Private DM State
  const [dmFlowEnabled, setDmFlowEnabled] = useState(initialData?.dm_flow_enabled ?? true);
  const [dmMessageText, setDmMessageText] = useState(
    initialData?.dm_message_text || 'Hey @{{commenter_name}}! Thanks for your comment. Here is your requested resource:'
  );
  const [quickReplies, setQuickReplies] = useState(
    (initialData?.dm_quick_replies || ['Get Playbook', 'Learn More']).join(', ')
  );

  // Follower Gate Policy
  const [followerPolicy, setFollowerPolicy] = useState<any>(
    initialData?.follower_gate_policy || 'SELF_ATTESTATION'
  );
  const [followerPrompt, setFollowerPrompt] = useState(
    initialData?.follower_prompt_text || 'Follow @ouraccount to support us, then tap below to claim your resource!'
  );

  // Resources State
  const [resourceName, setResourceName] = useState(
    initialData?.resources?.[0]?.name || 'Creator Growth Playbook PDF'
  );
  const [destinationUrl, setDestinationUrl] = useState(
    initialData?.resources?.[0]?.destination_url || 'https://example.com/playbook.pdf'
  );
  const [campaignTag, setCampaignTag] = useState(
    initialData?.resources?.[0]?.campaign_tag || 'reel_promo'
  );

  const parsedKeywordList = rawKeywords
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  const handleSave = () => {
    const parsedQuickReplies = quickReplies
      .split(',')
      .map((q) => q.trim())
      .filter(Boolean);

    const resources: Resource[] = destinationUrl
      ? [
          {
            name: resourceName || 'Resource Link',
            destination_url: destinationUrl,
            campaign_tag: campaignTag || undefined,
            enabled: true
          }
        ]
      : [];

    const payload: Partial<Automation> = {
      name,
      media_id: mediaId || undefined,
      status: 'ACTIVE',
      trigger_type: triggerType,
      keywords: parsedKeywordList,
      exclude_own_comments: excludeOwnComments,
      exclude_duplicate_commenters: excludeDuplicates,
      public_reply_enabled: publicReplyEnabled,
      public_reply_templates: publicReplyText ? [publicReplyText] : [],
      dm_flow_enabled: dmFlowEnabled,
      dm_message_text: dmMessageText,
      dm_quick_replies: parsedQuickReplies,
      follower_gate_policy: followerPolicy,
      follower_prompt_text: followerPrompt,
      resources
    };

    onSave(payload);
  };

  const steps = [
    { num: 1, title: 'Trigger & Scope', icon: Zap },
    { num: 2, title: 'Public Reply', icon: MessageSquare },
    { num: 3, title: 'Direct Message', icon: Send },
    { num: 4, title: 'Follower Gate', icon: ShieldCheck },
    { num: 5, title: 'Asset Delivery', icon: Link2 },
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-surface animate-fade-in"
        style={{
          width: '100%',
          maxWidth: 980
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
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
              <Sliders size={16} color="#60a5fa" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700 }}>
                {initialData ? 'Configure Automation Rule' : 'Create Automation Pipeline'}
              </h3>
              <p style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)' }}>
                Define per-Reel keyword matchers, compliant follower verification, and DM delivery
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-icon" title="Close Builder">
            <X size={15} />
          </button>
        </div>

        {/* 5-Column Equal Step Navigation Bar (Zero Horizontal Scroll) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#0c0c0f',
            flexShrink: 0
          }}
        >
          {steps.map((s) => {
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                style={{
                  padding: '10px 8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  fontSize: '0.76rem',
                  fontWeight: isCurrent ? 600 : 500,
                  color: isCurrent
                    ? 'var(--text-primary)'
                    : isDone
                    ? 'var(--status-success-text)'
                    : 'var(--text-tertiary)',
                  border: 'none',
                  borderBottom: isCurrent ? '2px solid var(--brand-primary)' : '2px solid transparent',
                  background: isCurrent ? 'rgba(59, 130, 246, 0.06)' : 'transparent',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap'
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: isCurrent
                      ? 'var(--brand-strong)'
                      : isDone
                      ? 'var(--status-success)'
                      : 'rgba(255, 255, 255, 0.07)',
                    color: isCurrent || isDone ? '#ffffff' : 'var(--text-tertiary)',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-mono)',
                    flexShrink: 0
                  }}
                >
                  {isDone ? <Check size={11} /> : s.num}
                </span>
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Split Body: Left Configuration + Right Smartphone Preview */}
        <div
          className="builder-split-pane"
          style={{
            display: 'grid',
            gridTemplateColumns: '1.25fr 0.95fr',
            minHeight: 410,
            overflow: 'hidden'
          }}
        >
          {/* Left Pane: Form Controls */}
          <div
            style={{
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
              borderRight: '1px solid var(--border-subtle)'
            }}
          >
            {/* STEP 1: TRIGGER & REEL */}
            {step === 1 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    Rule Identifier
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-text"
                    placeholder="e.g. Q4 Growth Playbook Delivery"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                      Target Media Scope
                    </label>
                    <select
                      value={mediaId}
                      onChange={(e) => setMediaId(e.target.value)}
                      className="input-select"
                    >
                      <option value="">Global Account Default (All Media)</option>
                      {allMedia.map((m) => (
                        <option key={m.media_id} value={m.media_id}>
                          {m.caption ? m.caption.slice(0, 38) + '...' : `Media #${m.media_id.slice(-6)}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                      Matching Logic
                    </label>
                    <select
                      value={triggerType}
                      onChange={(e) => setTriggerType(e.target.value)}
                      className="input-select"
                    >
                      <option value="CONTAINS_ANY">Contains ANY keyword</option>
                      <option value="EXACT_KEYWORD">EXACT keyword match</option>
                      <option value="CONTAINS_ALL">Contains ALL keywords</option>
                      <option value="ANY_COMMENT">Match ANY incoming comment</option>
                      <option value="REGEX">Regular Expression (Regex)</option>
                    </select>
                  </div>
                </div>

                {triggerType !== 'ANY_COMMENT' && (
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                      Trigger Keywords (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={rawKeywords}
                      onChange={(e) => setRawKeywords(e.target.value)}
                      className="input-text"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                      placeholder="PLAYBOOK, GUIDE, LINK"
                    />
                    {parsedKeywordList.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>Tokens:</span>
                        {parsedKeywordList.slice(0, 6).map((kw, i) => (
                          <span key={i} className="mono-chip">
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Safety Guardrail Switches */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginTop: 2
                  }}
                >
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: '#0c0c0f',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Ignore Self-Comments
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>
                        Prevent recursive loops
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={excludeOwnComments}
                      onClick={() => setExcludeOwnComments(!excludeOwnComments)}
                      className={`toggle-switch ${excludeOwnComments ? 'checked' : ''}`}
                    >
                      <span className="toggle-thumb" />
                    </button>
                  </div>

                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: '#0c0c0f',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Deduplicate Users
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>
                        Once per unique user
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={excludeDuplicates}
                      onClick={() => setExcludeDuplicates(!excludeDuplicates)}
                      className={`toggle-switch ${excludeDuplicates ? 'checked' : ''}`}
                    >
                      <span className="toggle-thumb" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: PUBLIC REPLY */}
            {step === 2 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: '#0c0c0f',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '0.84rem', fontWeight: 600 }}>Automated Public Thread Reply</h4>
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Post a public response directly beneath the user's Reel comment
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publicReplyEnabled}
                    onClick={() => setPublicReplyEnabled(!publicReplyEnabled)}
                    className={`toggle-switch ${publicReplyEnabled ? 'checked' : ''}`}
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>

                {publicReplyEnabled && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Public Comment Template
                      </label>
                      <button
                        type="button"
                        onClick={() => setPublicReplyText((prev) => `${prev} @{{commenter_name}}`)}
                        className="mono-chip"
                        style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                      >
                        + &#123;&#123;commenter_name&#125;&#125;
                      </button>
                    </div>
                    <textarea
                      value={publicReplyText}
                      onChange={(e) => setPublicReplyText(e.target.value)}
                      className="input-textarea"
                      style={{ minHeight: 92 }}
                      placeholder="Thanks @{{commenter_name}}! Check your direct messages for the link."
                    />
                    <span style={{ fontSize: '0.71rem', color: 'var(--text-tertiary)', marginTop: 6, display: 'block' }}>
                      Dynamic variables are automatically interpolated before calling the Meta Graph API.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: PRIVATE DM */}
            {step === 3 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: '#0c0c0f',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '0.84rem', fontWeight: 600 }}>Instagram Direct Message Dispatch</h4>
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Initiate a private reply thread in the commenter's Instagram inbox
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dmFlowEnabled}
                    onClick={() => setDmFlowEnabled(!dmFlowEnabled)}
                    className={`toggle-switch ${dmFlowEnabled ? 'checked' : ''}`}
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>

                {dmFlowEnabled && (
                  <>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          Primary DM Body Copy
                        </label>
                        <button
                          type="button"
                          onClick={() => setDmMessageText((prev) => `${prev} @{{commenter_name}}`)}
                          className="mono-chip"
                          style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                        >
                          + &#123;&#123;commenter_name&#125;&#125;
                        </button>
                      </div>
                      <textarea
                        value={dmMessageText}
                        onChange={(e) => setDmMessageText(e.target.value)}
                        className="input-textarea"
                        style={{ minHeight: 80 }}
                        placeholder="Hey @{{commenter_name}}! Thanks for your interest. Here is your link:"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                        Interactive Quick-Reply Payloads (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={quickReplies}
                        onChange={(e) => setQuickReplies(e.target.value)}
                        className="input-text"
                        placeholder="Get Playbook, Learn More, Visit Website"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* STEP 4: FOLLOWER GATE */}
            {step === 4 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {[
                    {
                      id: 'SELF_ATTESTATION',
                      title: 'User Self-Attestation (Recommended)',
                      desc: "Prompts user to follow your account and tap an 'I have followed' confirmation button."
                    },
                    {
                      id: 'SKIP',
                      title: 'Immediate Delivery (No Gate)',
                      desc: 'Delivers the destination resource URL immediately on initial comment trigger.'
                    },
                    {
                      id: 'VERIFIED_WHEN_SUPPORTED',
                      title: 'Graph API Scoped Check (With Fallback)',
                      desc: 'Queries follower relationship when supported; falls back to self-attestation.'
                    },
                  ].map((p) => {
                    const selected = followerPolicy === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setFollowerPolicy(p.id)}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 9,
                          background: selected ? 'var(--brand-subtle)' : '#0c0c0f',
                          border: selected ? '1px solid var(--brand-border)' : '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10
                        }}
                      >
                        <div
                          style={{
                            width: 15,
                            height: 15,
                            borderRadius: '50%',
                            border: selected ? '4px solid var(--brand-primary)' : '1px solid var(--border-strong)',
                            background: selected ? '#ffffff' : 'transparent',
                            flexShrink: 0
                          }}
                        />
                        <div>
                          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {p.title}
                          </div>
                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 1 }}>
                            {p.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {followerPolicy === 'SELF_ATTESTATION' ? (
                  <div>
                    <label style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                      Gate Prompt Message
                    </label>
                    <input
                      type="text"
                      value={followerPrompt}
                      onChange={(e) => setFollowerPrompt(e.target.value)}
                      className="input-text"
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: 'var(--status-warning-bg)',
                      border: '1px solid var(--status-warning-border)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      fontSize: '0.71rem',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    <Info size={14} color="var(--status-warning-text)" style={{ flexShrink: 0 }} />
                    <span>
                      <strong style={{ color: 'var(--status-warning-text)' }}>Meta Policy:</strong> Self-attestation via DM quick-replies is the approved compliant verification pattern.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: RESOURCE & DELIVERY */}
            {step === 5 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <div>
                  <h4 style={{ fontSize: '0.86rem', fontWeight: 600 }}>Destination Asset & Attribution</h4>
                  <p style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', marginTop: 2 }}>
                    Configure the resource payload and UTM tracking parameters dispatched upon completion
                  </p>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    Asset Display Title
                  </label>
                  <input
                    type="text"
                    value={resourceName}
                    onChange={(e) => setResourceName(e.target.value)}
                    className="input-text"
                    placeholder="e.g. 2026 Growth Playbook (PDF)"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    Destination URL
                  </label>
                  <input
                    type="url"
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    className="input-text"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                    placeholder="https://example.com/playbook.pdf"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    UTM Campaign Tag
                  </label>
                  <input
                    type="text"
                    value={campaignTag}
                    onChange={(e) => setCampaignTag(e.target.value)}
                    className="input-text"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                    placeholder="ig_reel_playbook"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right Pane: Realistic iOS / Instagram Dark Mode Mockup (Zero Scroll) */}
          <div
            style={{
              padding: '16px 20px',
              background: '#09090b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <span className="status-dot online" style={{ width: 5, height: 5 }} />
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  color: 'var(--text-tertiary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-mono)'
                }}
              >
                Live Recipient Simulation
              </span>
            </div>

            {/* Compact iOS Device Frame */}
            <div
              style={{
                width: 304,
                background: '#000000',
                borderRadius: 28,
                padding: 7,
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
              }}
            >
              <div
                style={{
                  background: '#0b0b0e',
                  borderRadius: 22,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  border: '1px solid rgba(255, 255, 255, 0.05)'
                }}
              >
                {/* Dynamic Island / Status Bar */}
                <div style={{ paddingTop: 7, paddingBottom: 5, display: 'flex', justifyContent: 'center', background: '#121216' }}>
                  <div style={{ width: 64, height: 13, borderRadius: 999, background: '#000000', border: '1px solid rgba(255,255,255,0.06)' }} />
                </div>

                {/* Instagram App Header */}
                <div
                  style={{
                    padding: '6px 12px 8px',
                    background: '#121216',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.07)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <InstagramIcon size={14} color="#fafafa" />
                    <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#fafafa' }}>
                      Instagram Direct
                    </span>
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                    PREVIEW
                  </span>
                </div>

                {/* Thread Body */}
                <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 9, fontSize: '0.73rem' }}>
                  {/* Section 1: Reel Comment Trigger */}
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    1. Reel Comment Thread
                  </div>

                  <div
                    style={{
                      background: '#16161a',
                      padding: '7px 10px',
                      borderRadius: 9,
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 8
                    }}
                  >
                    <span style={{ fontWeight: 600, color: 'var(--text-secondary)', fontSize: '0.68rem' }}>
                      @commenter_fan
                    </span>
                    <span style={{ color: '#fafafa', fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                      "{parsedKeywordList[0] || 'PLAYBOOK'}"
                    </span>
                  </div>

                  {/* Public Reply Preview */}
                  {publicReplyEnabled && (
                    <div
                      style={{
                        background: 'rgba(59, 130, 246, 0.08)',
                        padding: '7px 10px',
                        borderRadius: 9,
                        border: '1px solid rgba(59, 130, 246, 0.22)',
                        marginLeft: 12
                      }}
                    >
                      <div style={{ fontWeight: 600, color: '#60a5fa', fontSize: '0.65rem' }}>
                        Author Reply (Public)
                      </div>
                      <div
                        style={{
                          marginTop: 2,
                          color: 'var(--text-primary)',
                          lineHeight: 1.35,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {publicReplyText.replace('{{commenter_name}}', 'commenter_fan')}
                      </div>
                    </div>
                  )}

                  {/* Section 2: Direct Message Inbox */}
                  {dmFlowEnabled && (
                    <>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: 2 }}>
                        2. Direct Message Inbox
                      </div>

                      <div
                        style={{
                          background: '#1f1f24',
                          padding: '8px 10px',
                          borderRadius: '12px 12px 12px 4px',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          color: '#fafafa',
                          lineHeight: 1.38
                        }}
                      >
                        <div
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {followerPolicy === 'SELF_ATTESTATION'
                            ? followerPrompt
                            : dmMessageText.replace('{{commenter_name}}', 'commenter_fan')}
                        </div>

                        {/* Resource Card Attachment */}
                        {followerPolicy === 'SKIP' && destinationUrl && (
                          <div
                            style={{
                              marginTop: 6,
                              padding: '5px 8px',
                              background: 'rgba(16, 185, 129, 0.12)',
                              border: '1px solid rgba(16, 185, 129, 0.28)',
                              borderRadius: 6,
                              color: '#34d399',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: '0.68rem'
                            }}
                          >
                            <Link2 size={11} />
                            <span style={{ fontWeight: 600 }}>{resourceName}</span>
                          </div>
                        )}
                      </div>

                      {/* Quick Reply Chips */}
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {followerPolicy === 'SELF_ATTESTATION' ? (
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: 999,
                              background: '#2563eb',
                              color: '#ffffff',
                              fontSize: '0.68rem',
                              fontWeight: 600
                            }}
                          >
                            I've followed ✓
                          </span>
                        ) : (
                          quickReplies
                            .split(',')
                            .filter(Boolean)
                            .slice(0, 3)
                            .map((q, i) => (
                              <span
                                key={i}
                                style={{
                                  padding: '3px 9px',
                                  borderRadius: 999,
                                  background: 'transparent',
                                  border: '1px solid rgba(59, 130, 246, 0.45)',
                                  color: '#60a5fa',
                                  fontSize: '0.68rem',
                                  fontWeight: 500
                                }}
                              >
                                {q.trim()}
                              </span>
                            ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="btn-outline"
            >
              <ChevronLeft size={14} />
              <span>Previous</span>
            </button>
            <span className="tabular-nums" style={{ fontSize: '0.73rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
              Step {step} of 5
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" onClick={onClose} className="btn-outline">
              Cancel
            </button>
            {step < 5 ? (
              <button type="button" onClick={() => setStep((s) => Math.min(5, s + 1))} className="btn-primary">
                <span>Continue</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={handleSave} className="btn-accent">
                <Check size={14} />
                <span>Deploy Automation Rule</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
