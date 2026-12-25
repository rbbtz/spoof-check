import { domainOf, nextStep, SAY } from './core.js';
import { $, copy, day, el, num } from './kit.js';
import { check } from './live.js';

const BIN = { reject: 0, quarantine: 1, open: 2, watching: 2 };
let shown = null;
const N = 12;
function post(v, domain) {
  shown = [v, domain];
  const svg = $('post'), narrow = svg.clientWidth < 620, names = ['Turned away', 'Spam', 'Inbox'];
  const W = narrow ? 360 : 1200, H = narrow ? 514 : 330, start = narrow ? { x: 0, y: 0, w: 360, h: 118 } : { x: 0, y: 0, w: 300, h: H };
  const box = (i) => (narrow ? { x: 0, y: 132 + i * 132, w: 360, h: 118 } : { x: 330 + i * 295, y: 0, w: 280, h: H });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const place = (b, k) => { const c = narrow ? 6 : 3, s = narrow ? 54 : 78; return [b.x + (narrow ? 18 : 28) + (k % c) * s, b.y + (narrow ? 42 : 72) + Math.floor(k / c) * (narrow ? 34 : 58)]; };
  const target = (k) => (v === null ? start : box(v === 'partly' ? (k % 3 ? 1 : 2) : BIN[v]));
  const used = new Set(v === null ? [] : v === 'partly' ? [1, 2] : [BIN[v]]);
  if (svg.dataset.k !== String(narrow)) {
    svg.dataset.k = String(narrow);
    const r = (b, i) => [el('rect', { class: 'bin', 'data-i': i, x: b.x, y: b.y, width: b.w, height: b.h, rx: narrow ? 28 : 46 }), el('text', { x: b.x + (narrow ? 18 : 28), y: b.y + (narrow ? 29 : 44), text: i < 0 ? 'Fakes sent' : names[i] })];
    const s = narrow ? 0.72 : 1;
    svg.replaceChildren(...r(start, -1), ...[0, 1, 2].flatMap((i) => r(box(i), i)), ...Array.from({ length: N }, () => el('g', { class: 'mailer' }, el('rect', { width: 62 * s, height: 42 * s, rx: 9 * s }), el('path', { d: `M${9 * s} ${11 * s} ${31 * s} ${26 * s} ${53 * s} ${11 * s}` }))));
  }
  for (const b of svg.querySelectorAll('.bin')) b.classList.toggle('on', used.has(Number(b.dataset.i)));
  [...svg.querySelectorAll('.mailer')].forEach((m, k) => {
    let n = k;
    if (v === 'partly') n = k % 3 ? k - Math.floor(k / 3) - 1 : k / 3;
    const [x, y] = place(target(k), n);
    m.style.transitionDelay = v === null ? '0s' : `${k * 0.05}s`;
    m.style.transform = `translate(${x}px, ${y}px)`;
  });
  svg.setAttribute('aria-label', v === null ? 'Twelve fake emails wait to be sent.' : `Twelve fake emails from ${domain} end up in: ${[...used].map((i) => names[i]).join(' and ')}.`);
}
const SPF = { fail: 'It lists who may send and refuses everyone else.', soft: 'It lists who may send and marks everyone else as doubtful.', neutral: 'It lists senders but takes no side on anyone else.', open: 'It lets the whole internet send. Fix this first.', redirect: 'It points to another domain that holds the list.', missing: 'There is no list of who may send.' };
function result(r) {
  const step = nextStep(r.verdict, r.from);
  const b = el('button', { class: 'btn full', type: 'button', text: 'Copy the record' });
  if (step) b.addEventListener('click', () => copy(step.value, b));
  $('result').replaceChildren(
    el('div', {}, el('h2', { text: step ? 'The next step' : 'Nothing to fix here' }), el('p', { text: step ? step.why : 'This is the strictest rule there is. Keep an eye on the reports when you add a new sender.' }), ...(step ? [el('p', {}, 'Set this TXT record at ', el('b', { text: step.name })), el('code', { text: step.value }), b] : [])),
    el('dl', {},
      el('div', {}, el('dt', { text: 'What to do with fakes' }), el('dd', { text: r.dm.many ? 'There are two rules, so inboxes ignore both.' : r.dm.record ? `The rule comes from ${r.from}.${r.dm.reports ? ' Reports are on.' : ' Nobody gets the reports.'}` : 'No rule was found.' }), r.dm.record ? el('dd', {}, el('code', { text: r.dm.record })) : null),
      el('div', {}, el('dt', { text: 'Who may send' }), el('dd', { text: r.sp.many ? 'There are two lists, so inboxes ignore both.' : SPF[r.sp.end] }), r.sp.record ? el('dd', {}, el('code', { text: r.sp.record })) : null),
      el('div', {}, el('dt', { text: 'Where mail arrives' }), el('dd', { text: r.mail ? 'This domain takes email.' : 'This domain takes no email. It still needs a rule, because fakes can use its name.' })),
    ),
  );
  $('result').hidden = false;
}
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = domainOf($('domain').value);
  if (!d) { $('say').textContent = 'Type a domain such as yourcompany.com.'; return; }
  $('say').textContent = `Reading the records for ${d}.`;
  post(null);
  try {
    const r = await check(d);
    if (r.missing) { $('say').textContent = `${d} does not exist in DNS. Check the spelling.`; return; }
    $('headline').textContent = `${d} ${SAY[r.verdict]}`;
    $('say').textContent = '';
    post(r.verdict, d);
    result(r);
    history.replaceState(null, '', `#${d}`);
  } catch { $('say').textContent = navigator.onLine ? 'The DNS servers did not answer. Try again in a minute.' : 'This needs a connection.'; }
});
const s = await (await fetch('data/survey.json')).json();
const bad = s.open + s.watching + s.partly;
$('headline').textContent = 'Can a stranger send email as you?';
$('surveyhead').textContent = `${num(bad)} of ${num(s.mail)} popular domains let fakes through`;
$('surveysay').textContent = `I checked the 1,000 most visited domains on ${day(s.read)}. ${num(s.asked - s.failed)} answered and ${num(s.mail)} of those take email. ${num(s.open)} have no rule for fakes, ${num(s.watching)} only watch and ${num(s.partly)} stop some. The other ${num(s.quarantine + s.reject)} send every fake to spam or refuse it.`;
$('dots').append(...Array.from({ length: s.mail }, (_, i) => el('i', { class: i < bad ? 'bad' : null })));
$('dots').setAttribute('aria-label', `${bad} dark dots out of ${s.mail}`);
post(null);
let w = innerWidth;
addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; post(...shown); } });
const start = domainOf(decodeURIComponent(location.hash.slice(1)));
if (start) { $('domain').value = start; $('form').requestSubmit(); }
