import type { ActivityLogItem, Automation } from '@/types'

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export function timeAgo(iso: string): string {
  // Backend timestamps are UTC without an offset
  const then = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + 'Z').getTime()
  const seconds = Math.round((then - Date.now()) / 1000)
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86400], ['hour', 3600], ['minute', 60]]
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  return 'just now'
}

/** Whole days from now until an ISO time (backend times are UTC without an offset), never negative. */
export function daysUntil(iso: string): number {
  const then = new Date(/[zZ]|[+-]dd:dd$/.test(iso) ? iso : iso + 'Z').getTime()
  return Math.max(0, Math.floor((then - Date.now()) / 86_400_000))
}

export const formatNumber = (n: number) => new Intl.NumberFormat().format(n)

/** "1 comment", "3 comments" */
export const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`

/** Simulator runs (see backend TEST_COMMENT_PREFIX) */
export const isTestRun = (item: ActivityLogItem) => item.comment_id.startsWith('sim_cmt_')

/** What happened to this commenter, in their terms. */
export function describeOutcome(item: ActivityLogItem): { label: string; tone: 'live' | 'warn' | 'error' | 'paused' } {
  if (item.status === 'FAILED') return { label: "Couldn't send", tone: 'error' }
  if (item.resource_delivered) return { label: 'Got the link', tone: 'live' }
  if (item.dm_sent) return { label: 'DM sent, waiting for tap', tone: 'warn' }
  if (item.public_reply_sent) return { label: 'Replied publicly', tone: 'live' }
  return { label: 'Skipped', tone: 'paused' }
}

export function describeTrigger(a: Pick<Automation, 'trigger_type' | 'keywords' | 'channel'>): string {
  if (a.trigger_type === 'ANY_COMMENT') return a.channel === 'dm' ? 'Any message' : 'Any comment'
  const words = a.keywords.filter(Boolean).map((k) => `“${k}”`)
  if (!words.length) return 'No keyword yet'
  const joiner = a.trigger_type === 'CONTAINS_ALL' ? ' and ' : ' or '
  return `${a.channel === 'dm' ? 'Messages' : 'Comments'} with ${words.join(joiner)}`
}
