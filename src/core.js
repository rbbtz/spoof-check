// Reads a domain's public DNS records and says whether they tell inboxes to stop fakes.
export function domainOf(input) {
  let d = String(input).trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#\s]/)[0];
  if (d.includes('@')) d = d.split('@').pop();
  d = d.replace(/^www\./, '').replace(/\.$/, '').replace(/:\d+$/, '');
  return /^(?=.{4,253}$)([a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(d) ? d : null;
}
// Without a full public suffix list, the last two labels are a guess that a short list of exceptions corrects.
const TWO = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.jp', 'com.br', 'co.in', 'com.mx', 'co.za', 'com.sg', 'com.hk', 'co.kr', 'com.tr', 'com.cn']);
export function parentOf(d) {
  const p = d.split('.'), n = TWO.has(p.slice(-2).join('.')) ? 3 : 2;
  return p.length > n ? p.slice(-n).join('.') : null;
}
export function dmarc(records) {
  const r = records.filter((x) => /^v\s*=\s*DMARC1\s*(;|$)/i.test(x));
  if (r.length !== 1) return { policy: 'missing', record: r[0] || null, many: r.length > 1 };
  const tag = (t) => (r[0].match(new RegExp(`(?:^|;)\\s*${t}\\s*=\\s*([^;\\s]+)`, 'i')) || [])[1]?.toLowerCase();
  const p = tag('p');
  return { policy: ['none', 'quarantine', 'reject'].includes(p) ? p : 'missing', sub: tag('sp') || null, pct: tag('pct') ? Number(tag('pct')) : 100, reports: Boolean(tag('rua')), test: tag('t') === 'y', record: r[0] };
}
export function spf(records) {
  const r = records.filter((x) => /^v=spf1(\s|$)/i.test(x));
  if (r.length !== 1) return { end: 'missing', record: r[0] || null, many: r.length > 1 };
  const all = r[0].match(/(?:^|\s)([-~?+]?)all(?:\s|$)/i);
  const end = all ? { '-': 'fail', '~': 'soft', '?': 'neutral', '+': 'open', '': 'open' }[all[1]] : /\sredirect=/i.test(r[0]) ? 'redirect' : 'neutral';
  return { end, record: r[0] };
}
export const takesMail = (mx) => mx.length > 0 && !mx.every((m) => /^\d+\s+\.?$/.test(m.trim()));
export function verdict({ dm }) {
  if (dm.policy === 'missing') return 'open';
  if (dm.policy === 'none' || dm.test) return 'watching';
  return dm.pct < 100 ? 'partly' : dm.policy;
}
export const SAY = {
  open: 'gives inboxes no rule for fakes.',
  watching: 'sees the fakes but lets them in.',
  partly: 'stops only some of the fakes.',
  quarantine: 'sends fakes to spam.',
  reject: 'turns fakes away.',
};
export function nextStep(v, d) {
  const at = `_dmarc.${d}`;
  return {
    open: { why: 'Start by watching. This record blocks nothing. It asks for daily reports on who sends as you.', name: at, value: `v=DMARC1; p=none; rua=mailto:dmarc@${d}` },
    watching: { why: 'Read the reports until every real sender passes. Then send the fakes to spam.', name: at, value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${d}` },
    partly: { why: 'Part of the fake mail still gets through. Cover all of it.', name: at, value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${d}` },
    quarantine: { why: 'This already protects people. The last step refuses fakes outright, so nobody finds them in spam.', name: at, value: `v=DMARC1; p=reject; rua=mailto:dmarc@${d}` },
    reject: null,
  }[v];
}
