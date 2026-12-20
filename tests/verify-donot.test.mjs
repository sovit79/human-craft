import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(ROOT, 'scripts', 'verify-donot.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-verify-'));

function verify(orig, repaired, extra = [], files = {}) {
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(tmp, name), content, 'utf8');
  }
  const o = path.join(tmp, 'orig.md');
  const r = path.join(tmp, 'rep.md');
  fs.writeFileSync(o, orig, 'utf8');
  fs.writeFileSync(r, repaired, 'utf8');
  const res = spawnSync(process.execPath, [SCRIPT, '--orig', o, '--repaired', r, '--json', ...extra], {
    encoding: 'utf8',
    cwd: tmp,
  });
  let report = null;
  try {
    report = JSON.parse(res.stdout);
  } catch {
    /* error path */
  }
  return { code: res.status, report, stderr: res.stderr };
}

test('identical text passes with zero change rate', () => {
  const { code, report } = verify('A fox jumps over 25 dogs.', 'A fox jumps over 25 dogs.');
  assert.equal(code, 0);
  assert.equal(report.status, 'PASS');
  assert.equal(report.change_rate.ratio, 0);
});

test('a missing protected number fails', () => {
  const { code, report } = verify('전환율은 25% 올랐다.', '전환율은 20% 올랐다.');
  assert.equal(code, 1);
  assert.ok(report.errors.some((e) => e.category === 'currencies_and_percents' && e.kind === 'missing'));
  assert.ok(report.warnings.some((e) => e.category === 'currencies_and_percents' && e.kind === 'added'));
});

test('de-slopping AI-powered / State-of-the-art / Long-term is not a model-code violation', () => {
  const { code, report } = verify(
    'Our AI-powered platform and State-of-the-art tools support Long-term teams across every region we serve.',
    'Our modern platform and strong tools support teams across every region we serve.',
  );
  assert.equal(code, 0, JSON.stringify(report?.errors));
  assert.equal(report.errors.filter((e) => e.category !== 'model_codes').length, 0);
});

test('digit-bearing model / standard codes stay protected', () => {
  const { code, report } = verify('We ship ISO 13485 and GPT-4o with v1.2.0.', 'We ship ISO 13458 and GPT-4o with v1.2.0.');
  assert.equal(code, 1);
  assert.ok(report.errors.some((e) => e.category === 'model_codes' && e.token === 'ISO 13485'));
});

test('Korean particles after a pinned ASCII term are allowed', () => {
  const { code } = verify('ISO 13485를 획득했고 식약처가 승인했다.', 'ISO 13485는 획득했고 식약처가 승인했다.');
  assert.equal(code, 0);
});

test('changed direct quote fails', () => {
  const { code, report } = verify('She said "be the change you want" and left.', 'She said "be the chance you want" and left.');
  assert.equal(code, 1);
  assert.ok(report.errors.some((e) => e.category === 'direct_quotes'));
});

test('custom patterns run before numeric extraction (제3조 is not 3조)', () => {
  const profile = {
    guardrails: { change_rate: { unit: 'char', warn_ratio: 1, hard_ceiling_ratio: 1 } },
    donot: { patterns: [{ id: 'law', pattern: '제\\d+조', flags: 'gu' }] },
  };
  const files = { 'p.json': JSON.stringify(profile) };
  const { code, report } = verify('약관 제3조에 따라 처리됩니다.', '약관에 따라 처리됩니다.', ['--profile', 'p.json'], files);
  assert.equal(code, 1);
  assert.deepEqual(
    report.errors.map((e) => e.category),
    ['pattern:law'],
  );
});

test('added number is a warning by default and an error with --fail-on-added', () => {
  const ok = verify('속도가 빨라졌습니다.', '속도가 3배 빨라졌습니다.');
  assert.equal(ok.code, 0);
  assert.equal(ok.report.summary.errors, 0);
  assert.ok(ok.report.warnings.some((w) => w.category === 'numbers_and_units' && w.kind === 'added'));

  const strict = verify('속도가 빨라졌습니다.', '속도가 3배 빨라졌습니다.', ['--fail-on-added']);
  assert.equal(strict.code, 1);
  assert.ok(strict.report.errors.some((e) => e.category === 'numbers_and_units' && e.kind === 'added'));
});

test('warning-only run fails under --strict', () => {
  const r = verify('The CEO of Acme Corp announced it.', 'Acme Corp announced it.');
  assert.equal(r.code, 0);
  assert.ok(r.report.warnings.some((w) => w.category === 'acronyms'));
  const s = verify('The CEO of Acme Corp announced it.', 'Acme Corp announced it.', ['--strict']);
  assert.equal(s.code, 1);
});

test('change-rate defaults align with the skills (30% warn / 50% ceiling)', () => {
  const long = 'The quick brown fox jumps over the lazy dog near the river bank at noon today.';
  const { report } = verify('The quick brown fox jumps over the lazy dog near the river bank at noon today.', 'A fast fox leaped by the sleepy dog.');
  assert.equal(report.change_rate.warn_ratio, 0.3);
  assert.equal(report.change_rate.hard_ceiling_ratio, 0.5);
  assert.equal(report.change_rate.status, 'exceeded');
  assert.ok(long.length > 0);
});

test('preset needs --profile and overrides change_rate from a JSON profile', () => {
  const noProfile = verify('A fox jumps over a dog.', 'A fox jumped over the dog.', ['--preset', 'technical_doc']);
  assert.equal(noProfile.code, 2);
  const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'brand-profile.example.json'), 'utf8'));
  const orig = fs.readFileSync(path.join(ROOT, 'examples', 'writing-ko-before.md'), 'utf8');
  const rep = fs.readFileSync(path.join(ROOT, 'examples', 'writing-ko-after.md'), 'utf8');
  const res = verify(orig, rep, ['--profile', 'brand-profile.example.json', '--preset', 'technical_doc'], {
    'brand-profile.example.json': JSON.stringify(profile),
  });
  assert.equal(res.code, 1); // change rate > technical_doc ceiling (0.25)
  assert.equal(res.report.change_rate.warn_ratio, 0.15);
  assert.equal(res.report.change_rate.hard_ceiling_ratio, 0.25);
  assert.equal(res.report.change_rate.status, 'exceeded');
});

test('examples: Korean and English after files pass Do-NOT verification', () => {
  for (const lang of ['ko', 'en']) {
    const orig = fs.readFileSync(path.join(ROOT, 'examples', `writing-${lang}-before.md`), 'utf8');
    const rep = fs.readFileSync(path.join(ROOT, 'examples', `writing-${lang}-after.md`), 'utf8');
    const r = verify(orig, rep);
    assert.equal(r.code, 0, `${lang}: ${JSON.stringify(r.report?.errors)}`);
    assert.equal(r.report.summary.errors, 0);
  }
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
