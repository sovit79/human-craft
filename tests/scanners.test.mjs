import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-scan-'));

function run(script, args) {
  const res = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], {
    encoding: 'utf8',
    cwd: ROOT,
  });
  return { code: res.status, json: JSON.parse(res.stdout), stderr: res.stderr };
}

function write(name, content) {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, content, 'utf8');
  return p;
}

test('scan-tells: Korean before → after drops S1 tells', () => {
  const before = run('scan-tells.mjs', ['--input', path.join(ROOT, 'examples', 'writing-ko-before.md'), '--json']);
  const after = run('scan-tells.mjs', ['--input', path.join(ROOT, 'examples', 'writing-ko-after.md'), '--json']);
  assert.equal(before.json.language, 'ko');
  assert.ok(before.json.counts.S1 >= 3);
  assert.equal(after.json.counts.S1, 0);
  assert.ok(after.json.counts.S1 + after.json.counts.S2 <= 2);
});

test('scan-tells: English before → after drops all findings', () => {
  const before = run('scan-tells.mjs', ['--input', path.join(ROOT, 'examples', 'writing-en-before.md'), '--json']);
  const after = run('scan-tells.mjs', ['--input', path.join(ROOT, 'examples', 'writing-en-after.md'), '--json']);
  assert.equal(before.json.language, 'en');
  assert.ok(before.json.counts.S1 >= 2);
  assert.equal(after.json.counts.S1 + after.json.counts.S2 + after.json.counts.S3, 0);
});

test('scan-tells: Japanese slop is detected with JA ids', () => {
  const f = write('ja.md', '現代社会において、このツールは単なるアプリではなく、新しい働き方です。\n結論として、多様な機能を活用することが重要です。');
  const r = run('scan-tells.mjs', ['--input', f, '--json']);
  assert.equal(r.json.language, 'ja');
  const ids = new Set(r.json.findings.map((x) => x.id));
  for (const id of ['JA-B', 'JA-C', 'JA-A', 'JA-F']) assert.ok(ids.has(id), `missing ${id}`);
});

test('scan-tells: brand-profile banned_patterns and preferred_terms are applied', () => {
  const profile = {
    writing: {
      banned_patterns: { ko: { s1: ['혁신적인 전환점'] } },
      preferred_terms: [{ replace: '고객님들', with: '고객', locale: 'ko' }],
    },
  };
  const pf = write('profile.json', JSON.stringify(profile));
  const f = write('profile-doc.md', '이 제품은 혁신적인 전환점입니다. 고객님들께 감사드립니다.');
  const r = run('scan-tells.mjs', ['--input', f, '--profile', pf, '--json']);
  assert.ok(r.json.findings.some((x) => x.id === 'PROFILE-KO-S1' && x.severity === 'S1'));
  assert.ok(r.json.findings.some((x) => x.id === 'PROFILE-TERM'));
});

test('scan-tells: © symbol is not counted as a decorative emoji', () => {
  const f = write('copy.md', '© 2026 Example Corp. All rights reserved.');
  const r = run('scan-tells.mjs', ['--input', f, '--json']);
  assert.equal(r.json.metrics.decorative_emoji, 0);
  assert.equal(r.json.counts.S1, 0);
});

test('slop-scan: design example goes from heavy to clean', () => {
  const before = run('slop-scan.mjs', ['--input', path.join(ROOT, 'examples', 'design-before.html'), '--json']);
  const after = run('slop-scan.mjs', ['--input', path.join(ROOT, 'examples', 'design-after.html'), '--json']);
  assert.equal(before.json.band, 'heavy');
  assert.ok(before.json.slop_score >= 10);
  assert.ok(before.json.counts.S1 >= 5);
  assert.equal(after.json.slop_score, 0);
  assert.equal(after.json.band, 'clean');
});

test('slop-scan: catches left-border card and placeholder-only input', () => {
  const html = `<style>.card{border-left:4px solid #8b5cf6;border-radius:18px}</style>
  <input placeholder="email">`;
  const f = write('mini.html', html);
  const r = run('slop-scan.mjs', ['--input', f, '--json']);
  const ids = r.json.findings.map((x) => x.id);
  assert.ok(ids.includes('D-C'));
  assert.ok(ids.includes('D-H'));
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
