/**
 * Turns the JSON written by tests/responsive/audit.spec.ts into a Markdown report.
 *   tsx scripts/responsive-report.mts before   ->  audit/report.md
 *   tsx scripts/responsive-report.mts after    ->  audit/after-report.md
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type Case = {
  id: string;
  innerWidth: number;
  scrollWidth: number;
  overflow: boolean;
  offenders: { selector: string; left: number; right: number }[];
  smallTargets: { selector: string; w: number; h: number; text: string; inline: boolean }[];
  unnamed: string[];
  inputs: { selector: string; font: number; h: number }[];
  smallText: { selector: string; font: number; kind: 'body' | 'tiny'; count: number }[];
  images: { url: string; bytes: number; w: string | null }[];
  screenshot?: string;
};

const phase = process.argv[2] ?? 'run';
const dir = path.join('audit', phase, 'data');
if (!existsSync(dir)) throw new Error(`No audit data in ${dir}. Run the responsive suite with AUDIT_PHASE=${phase}.`);

const cases: Case[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as Case)
  .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));

const kb = (n: number) => `${Math.round(n / 1024)} KB`;
const shot = (c: Case) => (c.screenshot ? `[shot](${path.posix.relative('audit', c.screenshot)})` : '');
const targetsOf = (c: Case) => c.smallTargets.filter((t) => !t.inline);
const heavyOf = (c: Case) => c.images.filter((i) => i.bytes > 150 * 1024);
const failed = (c: Case) =>
  c.overflow || targetsOf(c).length > 0 || c.inputs.length > 0 || c.unnamed.length > 0 || heavyOf(c).length > 0;

const lines: string[] = [];
lines.push(`# Responsive audit: ${phase}`, '');
lines.push(`Generated ${new Date().toISOString()} from \`${dir}\`.`, '');
lines.push(
  'Fails on: horizontal overflow, tap targets under 44x44 (inline text links excluded), form controls under 16px, links/buttons without a name, images over 150 KB at 390px.',
  'Reported only: body text under 16px and any text under 12px.',
  '',
);

const total = cases.length;
const failing = cases.filter(failed).length;
lines.push('## Summary', '');
lines.push(`| Check | Failing cases |`, `| --- | --- |`);
lines.push(`| Any failure | ${failing} / ${total} |`);
lines.push(`| Horizontal overflow | ${cases.filter((c) => c.overflow).length} |`);
lines.push(`| Tap targets < 44px | ${cases.filter((c) => targetsOf(c).length).length} |`);
lines.push(`| Inputs < 16px | ${cases.filter((c) => c.inputs.length).length} |`);
lines.push(`| Unnamed links/buttons | ${cases.filter((c) => c.unnamed.length).length} |`);
lines.push(`| Images > 150 KB (390px) | ${cases.filter((c) => heavyOf(c).length).length} |`);
lines.push('');

// Pass/fail matrix: one row per route and locale, one column per width.
const widths = [...new Set(cases.map((c) => c.innerWidth))].sort((a, b) => a - b);
const rows = [...new Set(cases.map((c) => c.id.replace(/-\d+$/, '')))];
lines.push('## Pass / fail matrix', '');
lines.push(`| Route-locale | ${widths.join(' | ')} |`, `| --- | ${widths.map(() => '---').join(' | ')} |`);
for (const row of rows) {
  const cells = widths.map((w) => {
    const c = cases.find((x) => x.id === `${row}-${w}`);
    return c ? (failed(c) ? 'FAIL' : 'pass') : '-';
  });
  lines.push(`| ${row} | ${cells.join(' | ')} |`);
}
lines.push('');

// Images at 390px, summed per page.
const imageCases = cases.filter((c) => c.images.length > 0);
if (imageCases.length) {
  lines.push('## Image bytes at 390px', '');
  lines.push('| Page | Requests | Total | Largest | Largest `w=` |', '| --- | --- | --- | --- | --- |');
  for (const c of imageCases) {
    const total = c.images.reduce((s, i) => s + i.bytes, 0);
    const largest = [...c.images].sort((a, b) => b.bytes - a.bytes)[0]!;
    const maxW = Math.max(0, ...c.images.map((i) => Number(i.w ?? 0)));
    lines.push(`| ${c.id} | ${c.images.length} | ${kb(total)} | ${kb(largest.bytes)} | ${maxW || 'unoptimized'} |`);
  }
  lines.push('');
}

lines.push('## Failures', '');
for (const c of cases.filter(failed)) {
  lines.push(`### ${c.id} ${shot(c)}`, '');
  if (c.overflow) {
    lines.push(`- **Overflow**: scrollWidth ${c.scrollWidth} > ${c.innerWidth}`);
    for (const o of c.offenders) lines.push(`  - \`${o.selector}\` (left ${o.left}, right ${o.right})`);
  }
  for (const t of targetsOf(c)) lines.push(`- **Tap target** ${t.w}x${t.h}: \`${t.selector}\` "${t.text}"`);
  for (const i of c.inputs) lines.push(`- **Input font** ${i.font}px (height ${i.h}): \`${i.selector}\``);
  for (const u of c.unnamed) lines.push(`- **No accessible name**: \`${u}\``);
  for (const i of heavyOf(c)) lines.push(`- **Heavy image** ${kb(i.bytes)}: ${i.url.replace(/^https?:\/\/[^/]+/, '')}`);
  lines.push('');
}

// Small text is reported once per selector across the whole run, so the list stays readable.
const text = new Map<string, { font: number; kind: string; where: Set<string> }>();
for (const c of cases) {
  for (const s of c.smallText) {
    const key = `${s.kind}|${s.selector}|${s.font}`;
    const entry = text.get(key) ?? { font: s.font, kind: s.kind, where: new Set<string>() };
    entry.where.add(c.id.replace(/-\d+$/, ''));
    text.set(key, entry);
  }
}
if (text.size) {
  lines.push('## Small text (reported, not failed)', '');
  lines.push('| Kind | Size | Selector | Pages |', '| --- | --- | --- | --- |');
  for (const [key, v] of text) {
    const selector = key.split('|')[1];
    lines.push(
      `| ${v.kind === 'tiny' ? '< 12px' : 'body < 16px'} | ${v.font}px | \`${selector}\` | ${[...v.where].slice(0, 6).join(', ')}${v.where.size > 6 ? ', ...' : ''} |`,
    );
  }
  lines.push('');
}

// Inline links under 44px are allowed (WCAG 2.5.8 exempts links inside a sentence) but listed.
const inline = new Set(cases.flatMap((c) => c.smallTargets.filter((t) => t.inline).map((t) => t.selector)));
if (inline.size) {
  lines.push('## Inline text links under 44px (exempt, listed for review)', '');
  for (const s of inline) lines.push(`- \`${s}\``);
  lines.push('');
}

const out = phase === 'before' ? 'audit/report.md' : `audit/${phase}-report.md`;
writeFileSync(out, lines.join('\n'));
console.log(`${out}: ${failing}/${total} cases failing`);
