// Checks the 1,000 most visited domains on the Tranco list. Only totals are saved, never names.
// Usage: node scripts/survey.mjs top-1m.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { check } from '../src/live.js';
const names = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(0, 1000).map((l) => l.trim().split(',')[1]);
const out = []; let next = 0, failed = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < names.length) { const d = names[next++]; for (let k = 0; k < 6; k++) try { out.push(await check(d)); break; } catch { if (k === 5) failed++; else await new Promise((r) => setTimeout(r, 1500 * (k + 1))); } } }));
const mail = out.filter((r) => !r.missing && r.mail), count = {};
for (const r of mail) count[r.verdict] = (count[r.verdict] || 0) + 1;
const result = { read: new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), asked: names.length, failed, mail: mail.length, ...count, noSpf: mail.filter((r) => r.sp.end === 'missing').length };
writeFileSync(new URL('../data/survey.json', import.meta.url), JSON.stringify(result, null, 1));
console.log(result);
