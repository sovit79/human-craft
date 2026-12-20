#!/usr/bin/env node
/**
 * Regenerate desktop/ (Claude Desktop Projects upload pack) from skills/.
 *
 * Claude Desktop Projects upload files flat into one project, so files are prefixed by skill
 * (writing-, design-, image-) and skill-internal references are rewritten to the flat names.
 *
 * Usage:
 *   node scripts/sync-desktop.mjs          # write desktop/{writing,design,image}/
 *   node scripts/sync-desktop.mjs --check  # exit 1 if desktop/ is out of date
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['zh', 'ja', 'es', 'ar', 'pt', 'ko'];

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n?/g, '\n');
}

function stripExternalLinks(md) {
  return md.replace(/\[([^\]]+)\]\((?:\.\.\/)+[^)]+\)/g, '$1');
}

function stripScriptBlocks(md, patterns) {
  let out = md;
  for (const re of patterns) out = out.replace(re, '');
  return out;
}

function writingSkill() {
  let s = read('skills/humanize-writing/SKILL.md');
  s = s.replace(/   Optional mechanical pre-scan \(if Node is available\):\n(?:.*\n){3}/, '');
  s = s.replace(/   - \*Deterministic Do-NOT gate[\s\S]*?donot-report\.json`\.\n/, '');
  s = s.replace(/^- the Do-NOT verification result.*\n/m, '');
  s = s.replace(/`references\/lang\/(\w+)\/ai-tell-taxonomy\.md`/g, '`writing-taxonomy-$1.md`');
  s = s.replace(/`references\/lang\/(\w+)\/rewriting-playbook\.md`/g, '`writing-playbook-$1.md`');
  s = s.replace('`references/lang/{zh,ja,es,ar,pt,ko}/` — language taxonomies + rewriting playbooks.', '`writing-taxonomy-<code>.md` / `writing-playbook-<code>.md` — language packs (`zh`, `ja`, `es`, `ar`, `pt`, `ko`).');
  s = s.replaceAll('`references/ai-tell-taxonomy.md`', '`writing-taxonomy.md`');
  s = s.replaceAll('`references/rewriting-playbook.md`', '`writing-playbook.md`');
  s = s.replace(/- `scripts\/scan-tells\.mjs`.*\n/, '');
  return s.replace(/\n{3,}/g, '\n\n');
}

function writingLang(lang, kind) {
  const file = kind === 'taxonomy' ? `ai-tell-taxonomy.md` : `rewriting-playbook.md`;
  let s = read(`skills/humanize-writing/references/lang/${lang}/${file}`);
  s = s.replaceAll('`references/ai-tell-taxonomy.md`', '`writing-taxonomy.md`');
  s = s.replace(new RegExp('`' + lang + '/ai-tell-taxonomy\\.md`', 'g'), '`writing-taxonomy-' + lang + '.md`');
  return stripExternalLinks(s);
}

function designSkill() {
  let s = read('skills/humanize-design/SKILL.md');
  s = s.replace(/   Optional mechanical pre-scan \(if Node is available\):\n(?:.*\n){4}/, '');
  s = s.replaceAll('`references/design-slop-taxonomy.md`', '`design-taxonomy.md`');
  s = s.replaceAll('`references/de-slop-playbook.md`', '`design-playbook.md`');
  s = s.replace(/- `scripts\/slop-scan\.mjs`.*\n/, '');
  return s.replace(/\n{3,}/g, '\n\n');
}

function imageSkill() {
  let s = read('skills/humanize-image/SKILL.md');
  s = s.replaceAll('`references/image-tell-taxonomy.md`', '`image-taxonomy.md`');
  s = s.replaceAll('`references/fix-brief-template.md`', '`image-fix-brief-template.md`');
  s = stripExternalLinks(s);
  return s;
}

function build() {
  const files = {};
  files['writing/writing-SKILL.md'] = writingSkill();
  files['writing/writing-taxonomy.md'] = stripExternalLinks(read('skills/humanize-writing/references/ai-tell-taxonomy.md'));
  files['writing/writing-playbook.md'] = stripExternalLinks(read('skills/humanize-writing/references/rewriting-playbook.md'));
  for (const lang of LANGS) {
    files[`writing/writing-taxonomy-${lang}.md`] = writingLang(lang, 'taxonomy');
    files[`writing/writing-playbook-${lang}.md`] = writingLang(lang, 'playbook');
  }
  files['design/design-SKILL.md'] = designSkill();
  files['design/design-taxonomy.md'] = stripExternalLinks(read('skills/humanize-design/references/design-slop-taxonomy.md'));
  files['design/design-playbook.md'] = stripExternalLinks(read('skills/humanize-design/references/de-slop-playbook.md'));
  files['image/image-SKILL.md'] = imageSkill();
  files['image/image-taxonomy.md'] = stripExternalLinks(read('skills/humanize-image/references/image-tell-taxonomy.md'));
  files['image/image-fix-brief-template.md'] = stripExternalLinks(read('skills/humanize-image/references/fix-brief-template.md'));
  return files;
}

function main() {
  const check = process.argv.includes('--check');
  const files = build();
  let changed = 0;

  for (const dir of ['writing', 'design', 'image']) {
    const absDir = path.join(ROOT, 'desktop', dir);
    if (!check) fs.mkdirSync(absDir, { recursive: true });
    if (!fs.existsSync(absDir)) continue;
    for (const name of fs.readdirSync(absDir)) {
      const rel = `${dir}/${name}`;
      if (!(rel in files) && !check) {
        fs.unlinkSync(path.join(absDir, name));
        changed += 1;
      }
    }
  }

  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(ROOT, 'desktop', rel);
    const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').replace(/\r\n?/g, '\n') : null;
    if (current === content) continue;
    changed += 1;
    if (check) console.error(`desktop out of sync: desktop/${rel}`);
    else {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
  }

  if (check) {
    if (changed === 0) console.log('[sync-desktop] desktop/ is up to date');
    process.exit(changed === 0 ? 0 : 1);
  }
  console.log(`[sync-desktop] wrote ${Object.keys(files).length} files (${changed} changed)`);
}

main();
