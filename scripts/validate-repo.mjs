#!/usr/bin/env node
/**
 * Human Craft — repository consistency checks (zero dependencies; optional `yaml`).
 *
 * Checks: JSON validity · SKILL.md frontmatter · taxonomy ID uniqueness · relative markdown
 * links · .claude/skills == skills · desktop/ in sync · brand-profile YAML/JSON parity ·
 * version parity (package.json / plugin.json / CHANGELOG).
 *
 * Usage: node scripts/validate-repo.mjs
 * Exit codes: 0 all checks passed · 1 at least one failure
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const notes = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '_workspace') continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
}

const allFiles = walk(ROOT);
const rel = (abs) => path.relative(ROOT, abs).replace(/\\/g, '/');

// 1) JSON validity
for (const f of allFiles.filter((f) => f.endsWith('.json'))) {
  try {
    JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    errors.push(`JSON invalid: ${rel(f)} — ${e.message}`);
  }
}

// 2) SKILL.md frontmatter
for (const f of allFiles.filter((f) => path.basename(f) === 'SKILL.md')) {
  const text = readText(f);
  if (!text.startsWith('---\n')) {
    errors.push(`frontmatter missing: ${rel(f)}`);
    continue;
  }
  const fm = text.split('\n---\n')[0];
  const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim();
  const descMatch = fm.match(/^description:\s*(>-?|\|-?)?\s*([\s\S]*?)(?=^\w+:|$(?![\s\S]))/m);
  if (!name) errors.push(`frontmatter name missing: ${rel(f)}`);
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) errors.push(`frontmatter name not kebab-case: ${rel(f)} → ${name}`);
  const desc = descMatch ? descMatch[2].replace(/\s+/g, ' ').trim().replace(/^["']|["']$/g, '') : '';
  if (!desc) errors.push(`frontmatter description missing: ${rel(f)}`);
  else if (desc.length > 1024) errors.push(`frontmatter description > 1024 chars: ${rel(f)} (${desc.length})`);
}

// 3) taxonomy ID uniqueness per file
const idRe = /^##\s+([A-Z]{2,3}-[A-Z])\b/gm;
for (const f of allFiles.filter((f) => /taxonomy\.md$/.test(f))) {
  const seen = new Map();
  const text = readText(f);
  let m;
  while ((m = idRe.exec(text)) !== null) {
    seen.set(m[1], (seen.get(m[1]) ?? 0) + 1);
  }
  for (const [id, count] of seen) if (count > 1) errors.push(`duplicate taxonomy ID ${id} in ${rel(f)} (${count}x)`);
}

// 4) relative markdown links
for (const f of allFiles.filter((f) => f.endsWith('.md'))) {
  const text = readText(f);
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const link = m[1].split('#')[0];
    if (!link || /^(https?:|mailto:)/.test(link)) continue;
    const target = path.resolve(path.dirname(f), link);
    if (!fs.existsSync(target)) errors.push(`broken link in ${rel(f)}: ${m[1]}`);
  }
}

// 5) .claude/skills mirrors skills/
function listFiles(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const abs of walk(dir)) out[path.relative(dir, abs).replace(/\\/g, '/')] = readText(abs);
  return out;
}
const skills = listFiles(path.join(ROOT, 'skills'));
const claudeSkills = listFiles(path.join(ROOT, '.claude', 'skills'));
const missing = Object.keys(skills).filter((k) => !(k in claudeSkills));
const extra = Object.keys(claudeSkills).filter((k) => !(k in skills));
const differ = Object.keys(skills).filter((k) => k in claudeSkills && skills[k] !== claudeSkills[k]);
if (missing.length || extra.length || differ.length) {
  errors.push(`.claude/skills out of sync with skills/ (missing ${missing.length}, extra ${extra.length}, differ ${differ.length}); run the sync workflow or copy skills/ to .claude/skills/`);
}

// 6) desktop/ in sync
const sync = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'sync-desktop.mjs'), '--check'], { encoding: 'utf8' });
if (sync.status !== 0) {
  errors.push(`desktop/ out of sync with skills/; run: node scripts/sync-desktop.mjs\n${(sync.stderr || '').trim()}`);
}

// 7) brand-profile YAML/JSON parity (needs optional `yaml`)
let yaml = null;
try {
  yaml = await import('yaml');
} catch {
  notes.push('yaml package not installed — skipped YAML/JSON parity check (npm i --no-save yaml)');
}
if (yaml) {
  const yml = yaml.parse(fs.readFileSync(path.join(ROOT, 'brand-profile.example.yml'), 'utf8'));
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'brand-profile.example.json'), 'utf8'));
  if (JSON.stringify(yml) !== JSON.stringify(json)) {
    errors.push('brand-profile.example.yml and brand-profile.example.json differ; regenerate the JSON from the YAML');
  }
}

// 8) version parity
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8'));
if (pkg.version !== plugin.version) errors.push(`version mismatch: package.json ${pkg.version} vs plugin.json ${plugin.version}`);
const changelog = readText(path.join(ROOT, 'CHANGELOG.md'));
if (!changelog.includes(`## [${pkg.version}]`)) errors.push(`CHANGELOG.md has no "## [${pkg.version}]" section`);

// 9) required files
for (const req of ['LICENSE', 'README.md', 'CHANGELOG.md', 'CITATION.cff', 'commands/humanize.md', 'skills/humanize/SKILL.md', 'schemas/brand-profile.schema.json', 'brand-profile.example.yml', 'brand-profile.example.json']) {
  if (!fs.existsSync(path.join(ROOT, req))) errors.push(`required file missing: ${req}`);
}

for (const n of notes) console.log(`note: ${n}`);
if (errors.length) {
  console.error(`[validate-repo] ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(`[validate-repo] OK — ${allFiles.length} files checked`);
