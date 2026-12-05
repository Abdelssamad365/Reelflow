import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'

/*
  Plain-language starting points for ReelFlow's public legal pages (Meta App Review needs a
  privacy policy, terms and data-deletion instructions at public URLs). Have them reviewed
  for your country before a public launch. Contact address comes from VITE_SUPPORT_EMAIL.
*/
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL as string | undefined
const UPDATED = 'December 5, 2026'

function Contact() {
  return SUPPORT_EMAIL ? (
    <a className="text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
  ) : (
    <>the ReelFlow team</>
  )
}

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
            <svg viewBox="0 0 28 24" className="h-5 w-6" aria-hidden="true">
              <rect width="18" height="14" rx="7" className="fill-primary" />
              <rect x="10" y="8" width="18" height="14" rx="7" className="fill-bubble" />
            </svg>
            ReelFlow
          </Link>
          <nav className="flex gap-4 text-sm text-muted-foreground" aria-label="Legal">
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/data-deletion" className="hover:text-foreground">Data deletion</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {UPDATED}</p>
        <div className="mt-8 max-w-prose space-y-6 leading-relaxed [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </main>
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy policy">
      <p>
        ReelFlow helps Instagram creators and businesses reply to comments and messages automatically. This page explains
        what information ReelFlow handles, why, and how you can remove it.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Your ReelFlow account:</strong> your email address and sign-in details.</li>
        <li>
          <strong>Your connected Instagram professional account:</strong> its username, profile picture, account ID, your
          posts' captions and thumbnails, and an access token Instagram gives us so ReelFlow can act for you. The token is
          stored encrypted.
        </li>
        <li>
          <strong>People who interact with your automations:</strong> their Instagram username and ID, the comment or
          message that triggered an automation, what ReelFlow sent back, link taps, and an email address if they choose to
          give one in reply to your automation.
        </li>
      </ul>
      <h2>How we use it</h2>
      <p>
        Only to run the automations you set up: reading comments and messages on your connected account, replying and
        sending direct messages, showing you activity and contacts, and sending captured emails to a webhook you configure.
        We don't sell personal information and don't use it for advertising.
      </p>
      <h2>Who processes it</h2>
      <p>
        Meta (Instagram) provides the comments, messages and posts. ReelFlow runs on infrastructure from Render (servers),
        Neon (database and sign-in) and Vercel (website). They process data only to provide those services.
      </p>
      <h2>How long we keep it</h2>
      <p>
        As long as your Instagram account stays connected. Disconnecting it in Settings deletes the account and everything
        linked to it: posts, automations, activity and contacts.
      </p>
      <h2>Your choices</h2>
      <p>
        You can disconnect Instagram at any time, remove ReelFlow from your Instagram settings, or follow the steps on the{' '}
        <Link to="/data-deletion" className="text-primary underline">data deletion page</Link>. For anything else, contact <Contact />.
      </p>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of service">
      <p>By creating a ReelFlow account you agree to these terms.</p>
      <h2>Using ReelFlow</h2>
      <ul>
        <li>You may connect only Instagram professional accounts you own or are authorized to manage.</li>
        <li>
          You're responsible for the messages and links your automations send, and for following Instagram's Terms of Use,
          Community Guidelines and Platform Terms, including rules on messaging and spam.
        </li>
        <li>Don't use ReelFlow to send misleading, harmful or unlawful content, or to collect data people haven't agreed to give.</li>
      </ul>
      <h2>Availability</h2>
      <p>
        ReelFlow is offered as is, currently as an early-access beta. Features can change, and Instagram may limit what
        apps are allowed to do. We aren't liable for lost opportunities or data caused by outages or by Instagram changes.
      </p>
      <h2>Ending your use</h2>
      <p>
        You can stop at any time by disconnecting Instagram and deleting your data. We may suspend accounts that break these
        terms or Instagram's rules.
      </p>
      <h2>Contact</h2>
      <p>Questions about these terms: <Contact />.</p>
    </LegalLayout>
  )
}

export function DataDeletionPage() {
  const [params] = useSearchParams()
  const code = params.get('code')
  return (
    <LegalLayout title="Delete your data">
      {code && (
        <p role="status" className="rounded-card border bg-card p-4">
          Your deletion request was received and processed. Confirmation code: <strong className="font-mono">{code}</strong>
        </p>
      )}
      <p>You can remove your information from ReelFlow in any of these ways:</p>
      <ul>
        <li>
          <strong>In ReelFlow:</strong> go to Settings and choose Disconnect. This immediately deletes your connected
          Instagram account and its posts, automations, activity and contacts.
        </li>
        <li>
          <strong>In Instagram:</strong> open Settings, then Website permissions, then Apps and websites, and remove
          ReelFlow. Instagram tells us, and we delete the same data automatically.
        </li>
        <li><strong>By request:</strong> contact <Contact /> and we'll delete your ReelFlow account and all related data.</li>
      </ul>
    </LegalLayout>
  )
}
