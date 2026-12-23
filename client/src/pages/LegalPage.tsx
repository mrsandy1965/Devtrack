import { Link } from 'react-router-dom';

/**
 * DRAFTS. These describe what the code does, so they're a true starting point,
 * but the owner has to settle the wording and fill every [bracket] before launch.
 */
const PAGES = {
  terms: {
    title: 'Terms of service',
    body: [
      ['Who runs this', 'DevTrack is run by [legal name], [address]. Contact: [support email].'],
      ['Your account', 'Keep your password to yourself. You must be at least [age] to use DevTrack.'],
      ['Your content', 'What you add stays yours. You give us permission to store and show it only so the service can work.'],
      ['Paid plan', 'Pro renews every billing period until you cancel. You can cancel at any time under Settings, and you keep Pro until the period you paid for ends. Payments are handled by [payment provider], which appears on your receipt as the seller.'],
      ['Fair use', 'Don’t try to break into other accounts, overload the service or use it for anything unlawful. We may close accounts that do.'],
      ['No guarantee', '[Warranty and liability wording, checked for your country.]'],
      ['Law', 'These terms follow the law of [country or state].'],
    ],
  },
  privacy: {
    title: 'Privacy policy',
    body: [
      ['What we store', 'Your name, email address, time zone, a scrambled form of your password, and what you add: applications, habits, projects, tasks and focus sessions. If you connect GitHub, your username, the number of commits per day and, if you give one, an encrypted access token.'],
      ['What we use it for', 'To run DevTrack and to send the emails you asked for. We don’t sell it and we don’t show ads.'],
      ['Who else handles it', '[Hosting provider], [database provider], [email provider] and [payment provider]. We never see your card number. The page loads its font from Google Fonts, which sees your IP address.'],
      ['Your public profile', 'Off unless you turn it on. It shows your name, streaks, activity and career score, and your GitHub name if you verified it.'],
      ['Your choices', 'Under Settings you can download everything we hold about you, or delete your account and all of it at once. Backups are cleared within [number] days.'],
      ['Contact', '[Name or officer responsible], [support email].'],
    ],
  },
  refunds: {
    title: 'Refunds and cancellation',
    body: [
      ['Cancelling', 'Cancel at any time under Settings, then Billing and invoices. You keep Pro until the period you paid for ends.'],
      ['Refunds', '[Your refund rule, for example a full refund within 7 days of the first payment.]'],
      ['How to ask', 'Write to [support email] from the address on your account.'],
    ],
  },
};

export default function LegalPage({ page }: { page: keyof typeof PAGES }) {
  const { title, body } = PAGES[page];
  return (
    <div className="legal-page">
      <Link to="/" className="auth-logo">DevTrack</Link>
      <h1 className="page-title mb-24">{title}</h1>
      {body.map(([heading, text]) => (
        <section key={heading} className="mb-24"><h2 className="section-title">{heading}</h2><p className="text-secondary">{text}</p></section>
      ))}
    </div>
  );
}
