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
  Sparkles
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
  const [name, setName] = useState(initialData?.name || (targetMedia ? `Rule for Reel #${targetMedia.media_id.slice(-6)}` : 'New Reel Campaign'));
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
  const [quickReplies, setQuickReplies] = useState((initialData?.dm_quick_replies || ['Get Playbook', 'Learn More']).join(', '));

  // Follower Gate Policy
  const [followerPolicy, setFollowerPolicy] = useState<any>(initialData?.follower_gate_policy || 'SELF_ATTESTATION');
  const [followerPrompt, setFollowerPrompt] = useState(
    initialData?.follower_prompt_text || 'Follow @ouraccount to support us, then tap below to claim your resource! ✨'
  );

  // Resources State
  const [resourceName, setResourceName] = useState(initialData?.resources?.[0]?.name || 'Creator Growth Playbook PDF');
  const [destinationUrl, setDestinationUrl] = useState(initialData?.resources?.[0]?.destination_url || 'https://example.com/playbook.pdf');
  const [campaignTag, setCampaignTag] = useState(initialData?.resources?.[0]?.campaign_tag || 'reel_promo');

  const selectedMedia = allMedia.find((m) => m.media_id === mediaId) || targetMedia;

  const handleSave = () => {
    const parsedKeywords = rawKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const parsedQuickReplies = quickReplies
      .split(',')
      .map((q) => q.trim())
      .filter(Boolean);

    const resources: Resource[] = destinationUrl ? [
      {
        name: resourceName || 'Resource Link',
        destination_url: destinationUrl,
        campaign_tag: campaignTag || undefined,
        enabled: true
      }
    ] : [];

    const payload: Partial<Automation> = {
      name,
      media_id: mediaId || undefined,
      status: 'ACTIVE',
      trigger_type: triggerType,
      keywords: parsedKeywords,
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
    { num: 1, title: 'Trigger & Reel', icon: Zap },
    { num: 2, title: 'Public Reply', icon: MessageSquare },
    { num: 3, title: 'Private DM', icon: Send },
    { num: 4, title: 'Follower Gate', icon: ShieldCheck },
    { num: 5, title: 'Resource & Link', icon: Link2 },
  ];

  return (
    <div className="modal-overlay">
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: 980,
          height: '85vh',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#0d1322',
          borderColor: 'rgba(139, 92, 246, 0.4)',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(15, 23, 42, 0.6)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Sparkles size={18} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                {initialData ? 'Edit Automation Rule' : 'Create Reel Automation'}
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Step-by-step guided flow builder with live Instagram preview
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn-outline" style={{ padding: 6 }}>
            <X size={18} />
          </button>
        </div>

        {/* Step Progress Indicators */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', background: 'rgba(0, 0, 0, 0.2)' }}>
          {steps.map((s) => {
            const Icon = s.icon;
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            return (
              <div
                key={s.num}
                onClick={() => setStep(s.num)}
                style={{
                  flex: 1,
                  padding: '12px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  fontSize: '0.8rem',
                  fontWeight: isCurrent ? 700 : 500,
                  color: isCurrent ? '#a78bfa' : isDone ? '#34d399' : 'var(--text-dim)',
                  borderBottom: isCurrent ? '2px solid #8b5cf6' : '2px solid transparent',
                  background: isCurrent ? 'rgba(139, 92, 246, 0.08)' : 'transparent',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <div
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: isCurrent ? '#8b5cf6' : isDone ? '#10b981' : 'rgba(255, 255, 255, 0.1)',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {isDone ? <Check size={12} /> : s.num}
                </div>
                <span>{s.title}</span>
              </div>
            );
          })}
        </div>

        {/* Body (Form + Live Visual Preview) */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* Left: Configuration Steps */}
          <div style={{ flex: 1.2, padding: 24, display: 'flex', flexDirection: 'column', gap: 20, borderRight: '1px solid var(--border-subtle)', overflowY: 'auto' }}>
            {/* STEP 1: TRIGGER & REEL */}
            {step === 1 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Campaign Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-text"
                    style={{ marginTop: 6 }}
                    placeholder="e.g. Masterclass PDF Delivery"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Target Reel</label>
                  <select
                    value={mediaId}
                    onChange={(e) => setMediaId(e.target.value)}
                    className="input-select"
                    style={{ marginTop: 6 }}
                  >
                    <option value="">-- Apply to All Media (Account Default) --</option>
                    {allMedia.map((m) => (
                      <option key={m.media_id} value={m.media_id}>
                        {m.caption ? m.caption.slice(0, 50) + '...' : `Media #${m.media_id.slice(-6)}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Trigger Condition</label>
                  <select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                    className="input-select"
                    style={{ marginTop: 6 }}
                  >
                    <option value="CONTAINS_ANY">Comment contains ANY keyword</option>
                    <option value="EXACT_KEYWORD">Comment is EXACT keyword match</option>
                    <option value="CONTAINS_ALL">Comment contains ALL keywords</option>
                    <option value="ANY_COMMENT">Trigger on ANY new comment</option>
                    <option value="REGEX">Regular Expression match</option>
                  </select>
                </div>

                {triggerType !== 'ANY_COMMENT' && (
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      Trigger Keywords (comma separated)
                    </label>
                    <input
                      type="text"
                      value={rawKeywords}
                      onChange={(e) => setRawKeywords(e.target.value)}
                      className="input-text"
                      style={{ marginTop: 6 }}
                      placeholder="e.g. PLAYBOOK, GUIDE, LINK, SEND"
                    />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: 4, display: 'block' }}>
                      Keywords are normalized and matched case-insensitively.
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input
                      type="checkbox"
                      checked={excludeOwnComments}
                      onChange={(e) => setExcludeOwnComments(e.target.checked)}
                      style={{ width: 16, height: 16 }}
                    />
                    <span>Ignore comments made by the account itself (prevent recursive loops)</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input
                      type="checkbox"
                      checked={excludeDuplicates}
                      onChange={(e) => setExcludeDuplicates(e.target.checked)}
                      style={{ width: 16, height: 16 }}
                    />
                    <span>Ignore duplicate commenters who already triggered this flow</span>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 2: PUBLIC REPLY */}
            {step === 2 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Public Comment Reply</h4>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Automatically reply publicly to the commenter under the Reel
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={publicReplyEnabled}
                    onChange={(e) => setPublicReplyEnabled(e.target.checked)}
                    style={{ width: 20, height: 20, cursor: 'pointer' }}
                  />
                </div>

                {publicReplyEnabled && (
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      Reply Message Template
                    </label>
                    <textarea
                      value={publicReplyText}
                      onChange={(e) => setPublicReplyText(e.target.value)}
                      className="input-textarea"
                      style={{ marginTop: 6, minHeight: 90 }}
                      placeholder="e.g. Thanks @{{commenter_name}}! Check your direct messages for the link. 📥"
                    />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: 4, display: 'block' }}>
                      Tip: Use <code>&#123;&#123;commenter_name&#125;&#125;</code> to dynamically mention the commenter.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: PRIVATE DM */}
            {step === 3 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Instagram Direct Message (DM)</h4>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Sends a private reply into the commenter's direct inbox
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={dmFlowEnabled}
                    onChange={(e) => setDmFlowEnabled(e.target.checked)}
                    style={{ width: 20, height: 20, cursor: 'pointer' }}
                  />
                </div>

                {dmFlowEnabled && (
                  <>
                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        Message Intro Text
                      </label>
                      <textarea
                        value={dmMessageText}
                        onChange={(e) => setDmMessageText(e.target.value)}
                        className="input-textarea"
                        style={{ marginTop: 6, minHeight: 90 }}
                        placeholder="Hey @{{commenter_name}}! Thanks for your interest. Here is your link:"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        Interactive Quick-Reply Buttons (comma separated)
                      </label>
                      <input
                        type="text"
                        value={quickReplies}
                        onChange={(e) => setQuickReplies(e.target.value)}
                        className="input-text"
                        style={{ marginTop: 6 }}
                        placeholder="e.g. Get Playbook, Learn More, Visit Website"
                      />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: 4, display: 'block' }}>
                        Tappable buttons presented directly in the Instagram DM thread.
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* STEP 4: FOLLOWER GATE */}
            {step === 4 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Follower Eligibility Policy</h4>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Choose how the system handles follower verification
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    {
                      id: 'SELF_ATTESTATION',
                      title: 'User Self-Attestation (Recommended)',
                      desc: "Requests user to follow and present an 'I have followed' confirmation button before delivering."
                    },
                    {
                      id: 'SKIP',
                      title: 'Skip Follower Gate',
                      desc: 'Deliver resource link immediately without requiring follower verification.'
                    },
                    {
                      id: 'VERIFIED_WHEN_SUPPORTED',
                      title: 'Verified Status Required (When Supported)',
                      desc: 'Falls back gracefully if Meta API does not provide public follower verification for this user.'
                    },
                  ].map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setFollowerPolicy(p.id)}
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        background: followerPolicy === p.id ? 'rgba(139, 92, 246, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                        border: followerPolicy === p.id ? '1px solid #8b5cf6' : '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="radio"
                          name="policy"
                          checked={followerPolicy === p.id}
                          onChange={() => setFollowerPolicy(p.id)}
                        />
                        <strong style={{ fontSize: '0.875rem' }}>{p.title}</strong>
                      </div>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6, marginLeft: 24 }}>
                        {p.desc}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Educational Alert */}
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    display: 'flex',
                    gap: 10,
                    fontSize: '0.75rem',
                    color: '#fef3c7'
                  }}
                >
                  <Info size={18} color="#fbbf24" style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Meta API Compliance:</strong> The official Instagram API does not provide a general endpoint to verify whether an arbitrary commenter is a follower. Self-attestation is the approved compliant pattern.
                  </div>
                </div>

                {followerPolicy === 'SELF_ATTESTATION' && (
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Follow Prompt Text</label>
                    <textarea
                      value={followerPrompt}
                      onChange={(e) => setFollowerPrompt(e.target.value)}
                      className="input-textarea"
                      style={{ marginTop: 6, minHeight: 70 }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: RESOURCE & DELIVERY */}
            {step === 5 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Resource Delivery Details</h4>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Attach your Playbook PDF, product URL, or website landing page
                  </p>
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Resource Name</label>
                  <input
                    type="text"
                    value={resourceName}
                    onChange={(e) => setResourceName(e.target.value)}
                    className="input-text"
                    style={{ marginTop: 6 }}
                    placeholder="e.g. 2026 Growth Playbook PDF"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Destination URL</label>
                  <input
                    type="url"
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    className="input-text"
                    style={{ marginTop: 6 }}
                    placeholder="https://example.com/playbook.pdf"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Campaign Tag (UTM)</label>
                  <input
                    type="text"
                    value={campaignTag}
                    onChange={(e) => setCampaignTag(e.target.value)}
                    className="input-text"
                    style={{ marginTop: 6 }}
                    placeholder="e.g. ig_reel_playbook"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Visual Instagram Experience Mockup */}
          <div style={{ flex: 1, padding: 24, background: 'rgba(0, 0, 0, 0.3)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 14, letterSpacing: '0.05em' }}>
              Live Flow Preview
            </span>

            {/* Mock Smartphone Frame */}
            <div
              style={{
                width: 310,
                background: '#090d16',
                borderRadius: 24,
                border: '1px solid rgba(255, 255, 255, 0.15)',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.7)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {/* Phone Header */}
              <div style={{ padding: '10px 14px', background: '#111827', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <InstagramIcon size={16} color="#ec4899" />
                <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Instagram Direct</span>
              </div>

              {/* Phone Mock Content */}
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 330, fontSize: '0.78rem' }}>
                {/* 1. Comment Mock */}
                <div style={{ background: 'rgba(255, 255, 255, 0.04)', padding: 10, borderRadius: 10, border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <div style={{ fontWeight: 700, color: '#a78bfa', fontSize: '0.72rem' }}>@commenter_fan (Comment)</div>
                  <div style={{ marginTop: 2 }}>{rawKeywords.split(',')[0] || 'PLAYBOOK'}</div>
                </div>

                {/* 2. Public Reply Mock */}
                {publicReplyEnabled && (
                  <div style={{ background: 'rgba(99, 102, 241, 0.12)', padding: 10, borderRadius: 10, border: '1px solid rgba(99, 102, 241, 0.25)', marginLeft: 12 }}>
                    <div style={{ fontWeight: 700, color: '#818cf8', fontSize: '0.72rem' }}>Your Account (Public Reply)</div>
                    <div style={{ marginTop: 2 }}>
                      {publicReplyText.replace('{{commenter_name}}', 'commenter_fan')}
                    </div>
                  </div>
                )}

                {/* 3. DM Message Mock */}
                {dmFlowEnabled && (
                  <div style={{ background: 'rgba(236, 72, 153, 0.12)', padding: 10, borderRadius: 10, border: '1px solid rgba(236, 72, 153, 0.25)' }}>
                    <div style={{ fontWeight: 700, color: '#f472b6', fontSize: '0.72rem' }}>Direct Message</div>
                    <div style={{ marginTop: 2 }}>
                      {followerPolicy === 'SELF_ATTESTATION'
                        ? followerPrompt
                        : dmMessageText.replace('{{commenter_name}}', 'commenter_fan')}
                    </div>

                    {/* Destination Link */}
                    {followerPolicy === 'SKIP' && destinationUrl && (
                      <div style={{ marginTop: 8, padding: '6px 8px', background: 'rgba(16, 185, 129, 0.15)', borderRadius: 6, color: '#34d399', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Link2 size={13} />
                        <span style={{ fontWeight: 600 }}>{resourceName}</span>
                      </div>
                    )}

                    {/* Quick Reply Buttons */}
                    <div style={{ display: 'flex', gap: 5, marginTop: 10, flexWrap: 'wrap' }}>
                      {followerPolicy === 'SELF_ATTESTATION' ? (
                        <>
                          <span style={{ padding: '4px 8px', borderRadius: 12, background: '#8b5cf6', color: '#fff', fontSize: '0.7rem', fontWeight: 600 }}>
                            I've followed! ✅
                          </span>
                        </>
                      ) : (
                        quickReplies.split(',').filter(Boolean).map((q, i) => (
                          <span key={i} style={{ padding: '4px 8px', borderRadius: 12, background: 'rgba(255, 255, 255, 0.1)', color: '#fff', fontSize: '0.7rem' }}>
                            {q.trim()}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Navigation */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(15, 23, 42, 0.8)'
          }}
        >
          <button
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="btn-outline"
            style={{ opacity: step === 1 ? 0.4 : 1 }}
          >
            <ChevronLeft size={16} />
            <span>Previous</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {step < 5 ? (
              <button onClick={() => setStep((s) => Math.min(5, s + 1))} className="btn-primary">
                <span>Continue</span>
                <ChevronRight size={16} />
              </button>
            ) : (
              <button onClick={handleSave} className="btn-primary" style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)' }}>
                <Check size={16} />
                <span>Save & Activate Rule</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
