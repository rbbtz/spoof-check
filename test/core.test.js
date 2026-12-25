import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dmarc, domainOf, nextStep, parentOf, SAY, spf, takesMail, verdict } from '../src/core.js';

test('accepts a domain, a link or an email address', () => {
  for (const x of ['Stripe.com', 'https://www.stripe.com/pay?x=1', 'help@stripe.com', 'stripe.com.']) assert.equal(domainOf(x), 'stripe.com');
  for (const x of ['', 'stripe', 'a b', '-x.com', 'http://']) assert.equal(domainOf(x), null);
});
test('finds the parent domain', () => {
  assert.equal(parentOf('mail.shop.co.uk'), 'shop.co.uk');
  assert.equal(parentOf('shop.co.uk'), null);
  assert.equal(parentOf('a.b.com'), 'b.com');
});
test('reads the rule and not its neighbors', () => {
  assert.equal(dmarc(['v=DMARC1; sp=none; p=reject; rua=mailto:a@b.c']).policy, 'reject');
  assert.equal(dmarc(['v=DMARC1; p=quarantine; pct=20']).pct, 20);
  assert.equal(dmarc(['v=DMARC1; sp=reject']).policy, 'missing');
  assert.equal(dmarc(['v=spf1 -all']).policy, 'missing');
});
test('two DMARC records cancel each other out', () => assert.equal(dmarc(['v=DMARC1; p=reject', 'v=DMARC1; p=none']).policy, 'missing'));
test('reads how SPF ends', () => {
  assert.equal(spf(['v=spf1 include:_spf.google.com ~all']).end, 'soft');
  assert.equal(spf(['v=spf1 -all']).end, 'fail');
  assert.equal(spf(['v=spf1 +all']).end, 'open');
  assert.equal(spf(['v=spf1 redirect=_spf.x.com']).end, 'redirect');
  assert.equal(spf([]).end, 'missing');
});
test('a lone dot means the domain takes no mail', () => {
  assert.equal(takesMail(['0 .']), false);
  assert.equal(takesMail(['10 mx.a.com.']), true);
  assert.equal(takesMail([]), false);
});
test('every verdict has a sentence and a next step', () => {
  const v = (r) => verdict({ dm: dmarc(r) });
  assert.equal(v([]), 'open'); assert.equal(v(['v=DMARC1; p=none']), 'watching'); assert.equal(v(['v=DMARC1; p=reject; pct=50']), 'partly'); assert.equal(v(['v=DMARC1; p=reject']), 'reject');
  assert.equal(v(['v=DMARC1; p=reject; t=y']), 'watching');
  for (const k of Object.keys(SAY)) assert.ok(k === 'reject' ? nextStep(k, 'a.com') === null : nextStep(k, 'a.com').value.startsWith('v=DMARC1'));
});
test('the survey adds up', () => {
  const s = JSON.parse(readFileSync(new URL('../data/survey.json', import.meta.url)));
  assert.equal(['open', 'watching', 'partly', 'quarantine', 'reject'].reduce((a, k) => a + (s[k] || 0), 0), s.mail);
});
