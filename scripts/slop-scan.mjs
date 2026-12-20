#!/usr/bin/env node
/**
 * Human Craft — design slop scanner (mechanical layer for humanize-design).
 *
 * Scans HTML/CSS for the CSS-level AI-design tells (default purple gradients, Inter font,
 * glassmorphism, colored left-border cards, emoji icons, rounded-xl everywhere, blurred
 * animated blobs) and reports findings in the design-slop-taxonomy shape with a slop_score +
 * band. Layout and content judgements stay with the LLM detector.
 *
 * Usage: node scripts/slop-scan.mjs --input page.html [--json]
 * Exit codes: 0 scanned · 2 CLI / input error
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const PURPLE_HEX = /#(?:6366f1|4f46e5|4338ca|3730a3|7c3aed|8b5cf6|a855f7|9333ea|6d28d9|c084fc|818cf8|a78bfa)\b/i;
const PURPLE_TAILWIND = /\b(?:from|via|to)-(?:purple|indigo|violet|fuchsia)-\d{2,3}\b/;
const DARK_BG = /(?:background(?:-color)?\s*:\s*|bg-)(?:#(?:0[0-9a-f]{2}|1[0-9a-f]{2}|000000)|black\b|slate-9|gray-9|zinc-9|neutral-9|stone-9)/i;
const EMOJI_RE = /(?![©®™])\p{Extended_Pictographic}/gu;

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function contextOf(text, index, len = 90) {
  const start = Math.max(0, index - 30);
  return text.slice(start, index + len).replace(/\s+/g, ' ').trim();
}

function add(out, text, idx, len, finding) {
  out.push({
    ...finding,
    span: { start: idx, end: idx + len },
    location: `line ${lineOf(text, idx)}`,
    evidence: contextOf(text, idx, Math.max(len, 60)),
  });
}

function scan(text, out) {
  // D-A · gradients
  const gradientRe = /(?:linear-gradient|radial-gradient|conic-gradient)\([^)]{0,240}\)/gi;
  let purpleGradients = 0;
  for (const m of text.matchAll(gradientRe)) {
    const value = m[0];
    const idx = m.index ?? 0;
    if (PURPLE_HEX.test(value)) {
      purpleGradients += 1;
      add(out, text, idx, value.length, {
        id: 'D-A', severity: 'S1', selector: 'gradient',
        note: 'purple/indigo gradient (the most-cited AI-default look)',
        fix_direction: 'replace with one dominant brand color, or a subtle same-hue gradient',
      });
    }
  }
  let purpleClassGrad = 0;
  for (const m of text.matchAll(/class="[^"]*(?:bg-gradient[^"]*?(?:from|via|to)-(?:purple|indigo|violet|fuchsia)|(?:from|to)-(?:purple|indigo|violet)-\d{2,3}[^"]*)"/gi)) {
    purpleClassGrad += 1;
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-A', severity: 'S1', selector: 'class',
      note: 'Tailwind purple/indigo gradient classes',
      fix_direction: 'commit to the brand palette; one dominant color + sharp accent',
    });
  }
  // gradient text
  for (const m of text.matchAll(/background-clip\s*:\s*text|bg-clip-text/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-A', severity: 'S2', selector: 'headline',
      note: 'gradient-filled text',
      fix_direction: 'use flat ink for the headline; keep color for one accent word at most',
    });
  }
  // dark mode + violet accent
  if (DARK_BG.test(text) && (PURPLE_HEX.test(text) || PURPLE_TAILWIND.test(text))) {
    add(out, text, 0, 1, {
      id: 'D-A', severity: 'S1', selector: 'theme',
      note: 'default dark background with purple/violet accent',
      fix_direction: 'keep dark if the brand wants it, but pick a non-violet accent and verify AA contrast',
    });
  }

  // D-C · components
  for (const m of text.matchAll(/border-left\s*:\s*(?:3|4|5|6|8)px\s+solid\s+(?!\s*(?:#(?:eee|ddd|ccc|bbb|999|666|333|000|fff)\b|gray|grey|silver|transparent|currentColor))[^;\n]{1,40}/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-C', severity: 'S1', selector: 'card',
      note: 'colored left-border card (S1 per taxonomy)',
      fix_direction: 'remove the accent left border; use spacing, type, or a 1px neutral border instead',
    });
  }
  for (const m of text.matchAll(/border-l-(?:2|4|8)\b(?![^"]*\bborder-(?:transparent|gray|slate|zinc|neutral|stone))/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-C', severity: 'S1', selector: 'class',
      note: 'Tailwind colored left border utility',
      fix_direction: 'remove it; do not keep the colored-bar card pattern',
    });
  }
  let glass = 0;
  for (const m of text.matchAll(/backdrop-filter\s*:\s*blur\([^)]*\)|\bbackdrop-blur(?:-sm|-md|-lg|-xl)?\b/gi)) {
    glass += 1;
    if (glass <= 5) add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-C', severity: 'S2', selector: 'surface',
      note: 'glassmorphism / frosted blur surface',
      fix_direction: 'pick one surface language: crisp 1px borders or shadows, not blur on everything',
    });
  }
  const radii = [...text.matchAll(/\brounded-(?:xl|2xl|3xl)\b|border-radius\s*:\s*(?:1[2-9]|[2-9]\d)px/g)];
  if (radii.length >= 4) {
    add(out, text, radii[0].index ?? 0, radii[0][0].length, {
      id: 'D-C', severity: 'S2', selector: 'radius',
      note: `large border-radius used ${radii.length} times (uniform rounded-xl look)`,
      fix_direction: 'vary radius by role (some square, some round); drop the universal rounded-xl',
    });
  }

  // D-D · typography
  const interRe = /font-family\s*:\s*[^;{}]*(?:Inter|Roboto|Arial|system-ui)\b|family=Inter\b|\bInter\b(?=[^a-z-])|font-(?:sans)\b/gi;
  let interHits = 0;
  let firstInter = null;
  for (const m of text.matchAll(interRe)) {
    if (!/Inter|Roboto|Arial|system-ui/i.test(m[0])) continue;
    interHits += 1;
    if (firstInter === null) firstInter = m;
  }
  if (interHits > 0 && !/font-family\s*:\s*[^;{}]*(?:Fraunces|Playfair|Space Grotesk|DM Serif|Syne|Manrope|Sora|Clash|Newsreader|Instrument|Lora|Merriweather|Bricolage|Unbounded|IBM Plex)/i.test(text)) {
    add(out, text, firstInter.index ?? 0, firstInter[0].length, {
      id: 'D-D', severity: 'S1', selector: 'body',
      note: 'Inter/Roboto/Arial/system font as the only typeface',
      fix_direction: 'choose a display face with personality for headings + a readable text face; set a real type scale',
    });
  }

  // D-E · icons
  let emojiIcon = 0;
  for (const m of text.matchAll(EMOJI_RE)) {
    emojiIcon += 1;
    if (emojiIcon <= 5) add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-E', severity: 'S1', selector: 'icon',
      note: 'emoji used as an icon',
      fix_direction: 'use one intentional icon set (or custom marks) or no icon',
    });
  }
  for (const m of text.matchAll(/\blucide\b|\bfeather-icons\b/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-E', severity: 'S2', selector: 'icon-set',
      note: 'stock line-icon set (Lucide/Feather) untouched',
      fix_direction: 'pick an icon set deliberately and size/color it to the system, or draw a custom mark',
    });
    break;
  }

  // D-F · motion
  if (/@keyframes[^{]*{[^}]*(?:background-position|translate|rotate)[^}]*}/i.test(text) || /\banimate-(?:pulse|spin|bounce|ping)\b/.test(text)) {
    const m = text.match(/@keyframes[\s\S]{0,200}/i) || text.match(/\banimate-(?:pulse|spin|bounce|ping)\b/);
    add(out, text, m?.index ?? 0, m?.[0].length ?? 1, {
      id: 'D-F', severity: 'S2', selector: 'animation',
      note: 'reflexive background/motion animation',
      fix_direction: 'spend motion on one orchestrated page-load reveal, not drifting blobs or spinning accents',
    });
  }

  // D-B · layout hints
  for (const m of text.matchAll(/\bbento\b/g)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-B', severity: 'S2', selector: 'layout',
      note: 'bento grid naming/dependency',
      fix_direction: 'use a bento layout only when items genuinely differ in size/weight',
    });
    break;
  }

  // D-G · content placeholders
  for (const m of text.matchAll(/lorem ipsum|dolor sit amet/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-G', severity: 'S2', selector: 'copy',
      note: 'lorem-ipsum-flavored copy',
      fix_direction: 'write real copy or mark a clearly honest placeholder',
    });
    break;
  }
  for (const m of text.matchAll(/\b(?:10x|10×|99\.9%)\s*(?:faster|uptime|more)\b/gi)) {
    add(out, text, m.index ?? 0, m[0].length, {
      id: 'D-G', severity: 'S2', selector: 'copy',
      note: 'invented precision metric with no source',
      fix_direction: 'use a real measured number or drop the claim',
    });
    break;
  }

  // D-H · accessibility quick check: placeholder-only inputs
  const inputs = [...text.matchAll(/<input\b[^>]*>/gi)];
  const placeholderOnly = inputs.filter((m) => /placeholder\s*=/.test(m[0]) && !/aria-label\s*=/.test(m[0]));
  if (placeholderOnly.length > 0 && !/<label\b/i.test(text)) {
    add(out, text, placeholderOnly[0].index ?? 0, placeholderOnly[0][0].length, {
      id: 'D-H', severity: 'S2', selector: 'input',
      note: 'placeholder used as the only label',
      fix_direction: 'add real <label> elements and keep placeholder as an example, not a label',
    });
  }
}

function main() {
  const { values } = parseArgs({
    options: {
      input: { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  });
  if (values.help || !values.input) {
    console.error('Usage: node scripts/slop-scan.mjs --input <page.html> [--json]');
    process.exit(values.help ? 0 : 2);
  }
  try {
    const raw = fs.readFileSync(path.resolve(values.input), 'utf8').replace(/\r\n?/g, '\n');
    const text = raw.replace(/```[\s\S]*?```/g, '');
    const findings = [];
    scan(text, findings);
    findings.sort((a, b) => a.span.start - b.span.start);
    const counts = { S1: 0, S2: 0, S3: 0 };
    for (const f of findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
    const slopScore = findings.length;
    const band = slopScore >= 5 ? 'heavy' : slopScore >= 2 ? 'mild' : 'clean';
    const report = {
      tool: 'slop-scan',
      file: values.input,
      findings,
      slop_score: slopScore,
      band,
      counts,
    };
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`[slop-scan] score=${slopScore} band=${band} (S1 ${counts.S1} / S2 ${counts.S2} / S3 ${counts.S3})`);
      for (const f of findings) console.log(`  ${f.severity} ${f.id} ${f.location}: ${f.note}`);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }
}

main();
