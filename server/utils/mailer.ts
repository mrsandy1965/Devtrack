import axios from 'axios';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

interface Mail {
  to: string;
  subject: string;
  lines: string[];
  action?: { label: string; url: string };
}

/** Sends through Resend. Never throws: a mail outage shouldn't fail the request that caused it. */
export const sendMail = async ({ to, subject, lines, action }: Mail): Promise<boolean> => {
  const key = process.env.RESEND_API_KEY;
  const text = [...lines, ...(action ? [`${action.label}: ${action.url}`] : [])].join('\n\n');

  if (!key) {
    // In development the link is handy in the console. In production it would be a secret in the logs.
    if (process.env.NODE_ENV === 'production') console.error(`[mail] not sent, RESEND_API_KEY is not set: "${subject}"`);
    else if (process.env.NODE_ENV !== 'test') console.log(`\n[mail] to ${to}\n${subject}\n${text}\n`);
    return false;
  }

  const button = action
    ? `<p><a href="${escapeHtml(action.url)}" style="background:#6c63ff;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escapeHtml(action.label)}</a></p>`
    : '';
  const html = `<div style="font-family:system-ui,sans-serif;line-height:1.6">${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}${button}</div>`;

  try {
    await axios.post(
      'https://api.resend.com/emails',
      { from: process.env.MAIL_FROM || 'DevTrack <onboarding@resend.dev>', to, subject, text, html },
      { headers: { Authorization: `Bearer ${key}` }, timeout: 10_000 }
    );
    return true;
  } catch (err: any) {
    console.error(`[mail] "${subject}" failed:`, err.response?.data?.message || err.message);
    return false;
  }
};
