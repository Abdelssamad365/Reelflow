export interface InstagramAccount {
  id: string;
  instagram_user_id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
  connection_status: 'CONNECTED' | 'EXPIRED' | 'DISCONNECTED';
  token_expires_at?: string;
  webhook_warning?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaItem {
  id: string;
  instagram_account_id: string;
  media_id: string;
  media_type: 'VIDEO' | 'IMAGE' | 'CAROUSEL_ALBUM';
  media_product_type?: 'REELS' | 'FEED';
  caption?: string;
  thumbnail_url?: string;
  permalink?: string;
  comments_count: number;
  published_at?: string;
  automation_status: 'NONE' | 'ACTIVE' | 'PAUSED' | 'DRAFT' | 'ERROR';
  automation_id?: string;
}

export interface Resource {
  id?: string;
  name: string;
  destination_url: string;
  campaign_tag?: string;
  delivery_message?: string;
  enabled: boolean;
}

export interface Automation {
  id: string;
  instagram_account_id: string;
  media_id?: string;
  name: string;
  status: 'ACTIVE' | 'PAUSED' | 'DRAFT' | 'ERROR';
  priority: number;
  channel: 'comment' | 'dm' | 'story_mention';

  trigger_type: 'EXACT_KEYWORD' | 'CONTAINS_ANY' | 'CONTAINS_ALL' | 'ANY_COMMENT' | 'REGEX';
  keywords: string[];
  exclude_own_comments: boolean;
  exclude_duplicate_commenters: boolean;

  public_reply_enabled: boolean;
  public_reply_templates: string[];

  dm_flow_enabled: boolean;
  dm_message_text: string;
  dm_quick_replies: string[];

  follower_gate_policy: 'SKIP' | 'SELF_ATTESTATION' | 'VERIFIED_WHEN_SUPPORTED' | 'MANUAL';
  follower_prompt_text?: string;

  collect_email: boolean;
  email_prompt_text?: string | null;
  follow_up_enabled: boolean;
  follow_up_after_hours: number;
  follow_up_text?: string | null;

  cooldown_seconds: number;
  daily_action_limit?: number;

  resources: Resource[];
  created_at: string;
  updated_at: string;
}

export interface OverviewMetrics {
  comments_received: number;
  comments_matched: number;
  public_replies_sent: number;
  dms_sent: number;
  resources_delivered: number;
  link_clicks: number;
  failed_actions: number;
  active_automations_count: number;
  total_reels_count: number;
  match_rate_percentage: number;
}

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  media_id: string;
  comment_id: string;
  commenter_username?: string;
  comment_text: string;
  automation_id?: string;
  automation_name?: string;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'SKIPPED';
  eligibility_status: string;
  public_reply_sent: boolean;
  dm_sent: boolean;
  resource_delivered: boolean;
  actions_attempted: string[];
  actions_succeeded: string[];
  error_summary?: string;
}

export interface ActivityLogsResponse {
  items: ActivityLogItem[];
  total: number;
}

export interface WebhookStatus {
  callback_path: string;
  verify_token: string;
  webhook_verified_at?: string | null;
  last_webhook_received_at?: string | null;
  signature_verification_enabled: boolean;
  saved_app_id?: string;
  has_saved_app_secret: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  role: string;
}

export interface Me {
  id: string;
  email: string | null;
  workspaces: Workspace[];
}

export interface Contact {
  id: string;
  username: string | null;
  email: string | null;
  email_captured_at: string | null;
  last_automation: string | null;
  first_seen_at: string;
  last_seen_at: string;
}

export interface AutomationStats {
  triggered: number;
  links_sent: number;
  link_taps: number;
  emails: number;
}

export interface WorkspaceSettings {
  id: string;
  name: string;
  webhook_url: string | null;
}
