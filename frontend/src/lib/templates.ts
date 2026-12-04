import type { Automation } from '@/types'

/** Starting points for a new automation. Text uses {name} for the person's username. */
export interface Template {
  id: string
  title: string
  description: string
  patch: Partial<Automation> & { resources?: { name: string; destination_url: string; enabled: boolean }[] }
}

const link = (name: string) => [{ name, destination_url: '', enabled: true }]

export const TEMPLATES: Template[] = [
  {
    id: 'lead-magnet',
    title: 'Free guide for followers',
    description: 'They comment a word, follow you, leave their email, and get the guide.',
    patch: {
      channel: 'comment',
      keywords: ['GUIDE'],
      follower_gate_policy: 'SELF_ATTESTATION',
      collect_email: true,
      dm_message_text: "Here's your free guide, {name}! Enjoy.",
      resources: link('Get the guide'),
    },
  },
  {
    id: 'discount',
    title: 'Discount code',
    description: 'Comment a word, get a code in DMs. Great for launches.',
    patch: {
      channel: 'comment',
      keywords: ['CODE'],
      public_reply_templates: ['Check your DMs for the code, @{name}!'],
      dm_message_text: "Here's 15% off, {name}: use WELCOME15 at checkout.",
      resources: link('Shop now'),
    },
  },
  {
    id: 'waitlist',
    title: 'Waitlist sign-up',
    description: 'Collect emails from people who comment, then send the details.',
    patch: {
      channel: 'comment',
      keywords: ['WAITLIST'],
      collect_email: true,
      email_prompt_text: "What's the best email for the waitlist? Reply here.",
      dm_message_text: "You're on the list, {name}! Here's what's coming.",
      resources: link('See the details'),
    },
  },
  {
    id: 'dm-keyword',
    title: 'Link on request',
    description: 'Someone DMs you a word (or replies to your story with it) and gets the link.',
    patch: {
      channel: 'dm',
      keywords: ['LINK'],
      dm_message_text: 'Here you go, {name}!',
      resources: link('Open the link'),
    },
  },
  {
    id: 'story-mention',
    title: 'Thank story mentions',
    description: 'When someone mentions you in their story, thank them with a link.',
    patch: {
      channel: 'story_mention',
      keywords: [],
      dm_message_text: 'Thanks for the shout-out, {name}! Here’s something for you.',
      resources: link('Claim your thank-you'),
    },
  },
]
