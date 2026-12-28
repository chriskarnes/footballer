import { brandTokens } from './brand-colors';

/**
 * How every email the app sends looks: the name in a band of colour, the
 * words, one button. The site's shapes in each trainer's two colours, or
 * Train.futbol's navy and gold. Tables and inline styles, since that's what
 * mail apps draw; the plain-text version says the same things.
 */
export type Para =
  | string
  /** A button; `quiet` makes it a plain link. */
  | { label: string; href: string; quiet?: boolean }
  /** Someone's own words, in the pale band. */
  | { quote: string };

export type Look = { name: string; primary: string | null; accent: string | null };
export const PLATFORM: Look = { name: 'Train.futbol', primary: '#091C41', accent: '#F5B921' };

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const FONT = "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LOUD = "font-family:Anton,Impact,'Arial Narrow',system-ui,sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.02em";

export function render(m: {
  to: string; subject: string; paras: Para[]; look?: Look;
  /** The big line under the name. Left out, the words start straight away. */
  title?: string;
  /** Small print: why it came, and how to stop it. */
  foot?: Para[];
}) {
  const look = m.look ?? PLATFORM;
  // No colours of their own: ink and white, as the app is.
  const t = brandTokens(look.primary ?? '#111111', look.accent ?? '#FFFFFF').light;
  const c = (k: string) => t[k];
  const foot = m.foot ?? [];

  const text = [
    ...(m.title ? [m.title] : []),
    ...m.paras.map((p) => typeof p === 'string' ? p : 'quote' in p ? p.quote : `${p.label}: ${p.href}`),
    ...(foot.length ? ['--', ...foot.map((p) => typeof p === 'string' ? p : 'quote' in p ? p.quote : `${p.label}: ${p.href}`)] : []),
  ].join('\n\n');

  const body = m.paras.map((p) => {
    if (typeof p === 'string') return `<p style="margin:0 0 16px">${esc(p)}</p>`;
    if ('quote' in p) {
      return `<div style="margin:0 0 20px;padding:18px 20px;border-radius:16px;background:${c('--app-pale')};color:${c('--app-on-pale')};font-size:18px;line-height:1.5">${esc(p.quote).replace(/\r?\n/g, '<br>')}</div>`;
    }
    if (p.quiet) return `<p style="margin:0 0 16px"><a href="${esc(p.href)}" style="color:#1a1a1a;font-weight:600">${esc(p.label)}</a></p>`;
    return `<p style="margin:0 0 20px"><a href="${esc(p.href)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:${c('--md-sys-color-primary')};color:${c('--md-sys-color-on-primary')};text-decoration:none;font-weight:700">${esc(p.label)}</a></p>`;
  }).join('');
  const small = foot.map((p) => typeof p === 'string' ? `<p style="margin:0 0 6px">${esc(p)}</p>`
    : 'quote' in p ? '' : `<p style="margin:0 0 6px"><a href="${esc(p.href)}" style="color:#5c5c5c">${esc(p.label)}</a></p>`).join('');

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(m.subject)}</title></head>`
    + `<body style="margin:0;padding:0;background:#f3f3f3"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f3"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;${FONT};font-size:16px;line-height:1.5;color:#1a1a1a">`
    + `<tr><td style="padding:22px 24px;border-radius:20px 20px 0 0;background:${c('--app-brand-primary')};color:${c('--app-brand-secondary')};border-bottom:4px solid ${c('--app-accent-fill')}">`
    + `<div style="${LOUD};font-size:20px;line-height:1.2">${esc(look.name)}</div></td></tr>`
    + `<tr><td style="padding:28px 24px 12px;border-radius:0 0 20px 20px;background:#ffffff">`
    + (m.title ? `<h1 style="margin:0 0 16px;${LOUD};font-size:28px;line-height:1.15">${esc(m.title)}</h1>` : '')
    + `${body}</td></tr>`
    + (small ? `<tr><td style="padding:18px 24px;font-size:13px;line-height:1.5;color:#5c5c5c">${small}</td></tr>` : '')
    + `</table></td></tr></table></body></html>`;
  return { to: m.to, subject: m.subject, text, html };
}
