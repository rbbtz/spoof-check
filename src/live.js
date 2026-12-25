// Looks up public DNS records over the web. Cloudflare answers first and Google is the spare.
import { dmarc, parentOf, spf, takesMail, verdict } from './core.js';
const ASK = [(n, t) => [`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(n)}&type=${t}`, { headers: { accept: 'application/dns-json' } }], (n, t) => [`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}`]];
const KIND = { TXT: 16, MX: 15 };
export async function lookup(name, type) {
  let last;
  for (const ask of ASK)
    try {
      const r = await fetch(...ask(name, type));
      if (!r.ok) throw new Error(`DNS answered ${r.status}`);
      const j = await r.json();
      if (j.Status !== 0 && j.Status !== 3) throw new Error(`DNS error ${j.Status}`);
      return { exists: j.Status === 0, data: (j.Answer || []).filter((a) => a.type === KIND[type]).map((a) => (type === 'TXT' ? a.data.replace(/^"|"$/g, '').replace(/"\s*"/g, '').replace(/\\;/g, ';') : a.data)) };
    } catch (e) { last = e; }
  throw last;
}
export async function check(domain) {
  const [rule, txt, mx] = await Promise.all([lookup(`_dmarc.${domain}`, 'TXT'), lookup(domain, 'TXT'), lookup(domain, 'MX')]);
  if (!txt.exists && !mx.exists) return { domain, missing: true };
  let dm = dmarc(rule.data), from = domain;
  const parent = parentOf(domain);
  if (dm.policy === 'missing' && !dm.many && parent) {
    const up = dmarc((await lookup(`_dmarc.${parent}`, 'TXT')).data);
    if (up.policy !== 'missing') { dm = { ...up, policy: up.sub || up.policy }; from = parent; }
  }
  const r = { domain, from, dm, sp: spf(txt.data), mail: takesMail(mx.data) };
  return { ...r, verdict: verdict(r) };
}
