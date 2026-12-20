#!/usr/bin/env node
/**
 * Human Craft — Do-NOT preservation & change-rate verifier.
 *
 * Compares an original text with a repaired text and fails if a protected token
 * (number, unit, date, currency, direct quote, URL/email/inline code, model/standard code,
 * pinned term or custom pattern) disappeared or changed, or if the change-rate ceiling is
 * exceeded.
 *
 * Usage:
 *   node scripts/verify-donot.mjs --orig original.md --repaired repaired.md \
 *     [--profile brand-profile.yml|brand-profile.json] [--preset technical_doc] \
 *     [--extra-terms "Human Craft,ISO 13485"] [--json] [--strict] [--fail-on-added]
 *
 * Exit codes: 0 PASS · 1 FAIL · 2 CLI / configuration error
 *
 * Node 18+. YAML profiles need the optional `yaml` package; JSON profiles need nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const DEFAULT_PROFILE = {
  guardrails: {
    change_rate: { unit: 'char', warn_ratio: 0.30, hard_ceiling_ratio: 0.50 },
    strict_donot_failure: true,
  },
  donot: {
    extractors: {
      numbers_and_units: true,
      dates_and_times: true,
      currencies_and_percents: true,
      direct_quotes: true,
      urls_emails_code: true,
      model_codes: true,
      capitalized_proper_nouns: true,
      acronyms: true,
    },
    allow_thousand_separator_change: false,
    fail_on_added_numbers: false,
    terms: [],
    patterns: [],
  },
};

const EN_STOPWORDS = new Set([
  'The', 'This', 'That', 'These', 'Those', 'However', 'Moreover', 'Furthermore',
  'Additionally', 'Therefore', 'Consequently', 'Meanwhile', 'Overall', 'Finally',
  'First', 'Second', 'Third', 'Next', 'Then', 'Note', 'Summary', 'Conclusion',
  'Example', 'Overview', 'Here', 'There', 'When', 'Where', 'While', 'Although',
  'Because', 'Since', 'Before', 'After', 'During', 'Without', 'Within', 'Using',
]);

const WARNING_CATEGORIES = new Set([
  'capitalized_proper_nouns',
  'acronyms',
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(raw) {
  return raw.replace(/\r\n?/g, '\n').normalize('NFC');
}

function normalizeToken(token, { allowThousandSeparatorChange = false } = {}) {
  let out = token.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (allowThousandSeparatorChange) {
    out = out.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  }
  return out;
}

function compilePatterns(patterns = []) {
  return patterns.map((p) => {
    if (!p || typeof p.pattern !== 'string' || !p.id) {
      throw new Error('Each donot.patterns entry needs { id, pattern }.');
    }
    if (p.pattern.length > 500) {
      throw new Error(`donot.patterns[${p.id}] is longer than 500 chars.`);
    }
    const flags = [...new Set(`${p.flags ?? 'gu'}gu`.split(''))]
      .filter((f) => 'dgimsuvy'.includes(f))
      .join('');
    try {
      return { ...p, re: new RegExp(p.pattern, flags) };
    } catch (err) {
      throw new Error(`Invalid regex in donot.patterns[${p.id}]: ${err.message}`);
    }
  });
}

function mergeProfile(base, user, presetName) {
  if (presetName && !user) {
    throw new Error(`Preset "${presetName}" needs a --profile that defines writing.presets.`);
  }
  const merged = {
    guardrails: {
      ...base.guardrails,
      ...(user?.guardrails ?? {}),
      change_rate: {
        ...base.guardrails.change_rate,
        ...(user?.guardrails?.change_rate ?? {}),
      },
    },
    donot: {
      ...base.donot,
      ...(user?.donot ?? {}),
      extractors: {
        ...base.donot.extractors,
        ...(user?.donot?.extractors ?? {}),
      },
      terms: [...(user?.donot?.terms ?? [])],
      patterns: [...(user?.donot?.patterns ?? [])],
    },
  };

  if (presetName) {
    const preset = user?.writing?.presets?.[presetName];
    if (!preset) {
      throw new Error(`Preset "${presetName}" not found in writing.presets.`);
    }
    // The verifier only consumes the change-rate overrides; the other preset fields
    // (formality, min_severity_to_fix, max_sentence_chars, emoji_policy) guide the LLM.
    if (preset.change_rate) {
      merged.guardrails.change_rate = {
        ...merged.guardrails.change_rate,
        ...preset.change_rate,
      };
    }
  }
  return merged;
}

async function loadProfile(profilePath) {
  if (!profilePath) return null;
  const resolved = path.resolve(profilePath);
  const raw = fs.readFileSync(resolved, 'utf8');
  const ext = path.extname(resolved).toLowerCase();

  if (ext === '.json') return JSON.parse(raw);
  if (ext === '.yml' || ext === '.yaml') {
    try {
      const yaml = await import('yaml');
      return yaml.parse(raw);
    } catch {
      throw new Error(
        'Reading a YAML profile needs the "yaml" package: npm install --save-dev yaml  (or use a .json profile)',
      );
    }
  }
  throw new Error(`Unsupported profile extension: ${ext} (.yml/.yaml/.json)`);
}

function addToMap(map, key, sample) {
  const cur = map.get(key);
  if (cur) cur.count += 1;
  else map.set(key, { count: 1, sample });
}

function extractAndMask(buf, regex, map, normOpts, groupIndex = 0) {
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  return buf.replace(re, (...args) => {
    const full = args[0];
    const value = groupIndex > 0 ? (args[groupIndex] ?? full) : full;
    const key = normalizeToken(value, normOpts);
    if (key) addToMap(map, key, value);
    return full.replace(/[^\n]/g, ' ');
  });
}

function extractWithoutMask(text, regex, map, normOpts, captureGroups = []) {
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  for (const match of text.matchAll(re)) {
    let value = match[0];
    if (captureGroups.length > 0) {
      for (const idx of captureGroups) {
        if (match[idx] !== undefined) {
          value = match[idx];
          break;
        }
      }
    }
    const key = normalizeToken(value, normOpts);
    if (key) addToMap(map, key, value);
  }
}

function isSentenceInitial(text, offset) {
  const before = text.slice(0, offset);
  const trimmed = before.replace(/[ \t"'“”‘’(\[]+$/u, '');
  if (trimmed.length === 0) return true;
  if (/[\n.!?:]$/.test(trimmed)) return true;
  return false;
}

function countPinnedTerm(text, term, caseSensitive = true) {
  const escaped = escapeRegExp(term.normalize('NFC'));
  const startsAscii = /^[A-Za-z0-9]/.test(term);
  const endsAscii = /[A-Za-z0-9]$/.test(term);
  const prefix = startsAscii ? '(?<![A-Za-z0-9_])' : '';
  const suffix = endsAscii ? '(?![A-Za-z0-9_])' : '';
  const flags = caseSensitive ? 'gu' : 'giu';
  const re = new RegExp(`${prefix}${escaped}${suffix}`, flags);
  return (text.match(re) || []).length;
}

function extractAutoTokens(rawText, donotConfig) {
  const ex = donotConfig.extractors;
  const normOpts = {
    allowThousandSeparatorChange: Boolean(donotConfig.allow_thousand_separator_change),
  };

  const buckets = {
    urls: new Map(),
    emails: new Map(),
    inline_code: new Map(),
    direct_quotes: new Map(),
    dates_and_times: new Map(),
    currencies_and_percents: new Map(),
    numbers_and_units: new Map(),
    model_codes: new Map(),
    bare_numbers: new Map(),
    capitalized_proper_nouns: new Map(),
    acronyms: new Map(),
  };
  for (const p of donotConfig.patterns ?? []) buckets[`pattern:${p.id}`] = new Map();

  let work = rawText;

  // 0) Fenced code blocks: whole block is code, not prose.
  work = work.replace(/```[\s\S]*?```/gu, (m) => m.replace(/[^\n]/g, ' '));

  // 1) URLs / emails / inline code
  if (ex.urls_emails_code) {
    work = extractAndMask(work, /https?:\/\/[^\s<>)"'\]`]+/giu, buckets.urls, normOpts);
    work = extractAndMask(
      work,
      /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gu,
      buckets.emails,
      normOpts,
    );
    work = extractAndMask(work, /`([^`\n]+)`/gu, buckets.inline_code, normOpts, 1);
  }

  // 2) Direct quotes (captured without masking - numbers inside stay protected by the quote)
  if (ex.direct_quotes) {
    extractWithoutMask(work, /"([^"\n]{2,})"/gu, buckets.direct_quotes, normOpts, [1]);
    extractWithoutMask(work, /“([^”\n]{2,})”/gu, buckets.direct_quotes, normOpts, [1]);
    extractWithoutMask(work, /「([^」\n]+)」|『([^』\n]+)』/gu, buckets.direct_quotes, normOpts, [1, 2]);
    extractWithoutMask(work, /«([^»\n]+)»/gu, buckets.direct_quotes, normOpts, [1]);
    extractWithoutMask(
      work,
      /(?<![\p{L}\p{N}])‘([^’\n]{2,})’(?![\p{L}\p{N}])/gu,
      buckets.direct_quotes,
      normOpts,
      [1],
    );
  }

  // 3) Custom profile patterns BEFORE numeric extraction, so legal citations such as
  //    "제3조" are not also counted as "3조" (3 trillion). Matches are masked.
  for (const p of donotConfig.patterns ?? []) {
    work = extractAndMask(work, p.re, buckets[`pattern:${p.id}`], normOpts);
  }

  // 4) Dates & times
  if (ex.dates_and_times) {
    work = extractAndMask(
      work,
      /\b\d{4}[-./](?:0?[1-9]|1[0-2])[-./](?:0?[1-9]|[12]\d|3[01])\b/gu,
      buckets.dates_and_times,
      normOpts,
    );
    work = extractAndMask(
      work,
      /\d{4}\s*년\s*(?:0?[1-9]|1[0-2])\s*월(?:\s*(?:0?[1-9]|[12]\d|3[01])\s*일)?/gu,
      buckets.dates_and_times,
      normOpts,
    );
    work = extractAndMask(
      work,
      /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?\b/giu,
      buckets.dates_and_times,
      normOpts,
    );
    work = extractAndMask(
      work,
      /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b/gu,
      buckets.dates_and_times,
      normOpts,
    );
  }

  // 5) Currencies & percentages
  if (ex.currencies_and_percents) {
    work = extractAndMask(
      work,
      /(?:[$€£¥₩]|(?<![A-Za-z0-9_])(?:KRW|USD|EUR|JPY|GBP|CNY)(?![A-Za-z]))\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:B|M|K|billion|million|thousand|조|억|만|천)(?:\s*원)?)?/giu,
      buckets.currencies_and_percents,
      normOpts,
    );
    work = extractAndMask(
      work,
      /(?<![A-Za-z0-9_.])\d[\d,]*(?:\.\d+)?(?:\s*[-–~]\s*\d[\d,]*(?:\.\d+)?)?\s*(?:(?:B|M|K|billion|million|thousand|조|억|만|천)\s*)?(?:원|달러|유로|엔|위안|KRW|USD|EUR|JPY|GBP|CNY)(?![A-Za-z])/giu,
      buckets.currencies_and_percents,
      normOpts,
    );
    work = extractAndMask(
      work,
      /(?<![A-Za-z0-9_.])\d[\d,]*(?:\.\d+)?(?:\s*[-–~]\s*\d[\d,]*(?:\.\d+)?)?\s*%/gu,
      buckets.currencies_and_percents,
      normOpts,
    );
  }

  // 6) Numbers with units
  if (ex.numbers_and_units) {
    work = extractAndMask(
      work,
      /(?<![A-Za-z0-9_.])\d[\d,]*(?:\.\d+)?(?:\s*[-–~]\s*\d[\d,]*(?:\.\d+)?)?\s*(?:°[CF]|℃|배|x|개월|시간|명|건|개|회|분|초|일|주|년|조|억|만|천|CBM|lbs|GHz|MHz|kHz|Hz|KB|MB|GB|TB|kg|mg|lb|cm|mm|km|m²|㎡|mL|ml|ms|px|rem|em|pt|g|L|m|s)(?![A-Za-z0-9])/gu,
      buckets.numbers_and_units,
      normOpts,
    );
  }

  // 7) Model / standard codes — only codes containing digits or version numbers.
  //    Deliberately NOT matching Title-Case hyphenated words ("AI-powered", "State-of-the-art",
  //    "Long-term") — those are AI-slop phrases the repair step is supposed to remove.
  if (ex.model_codes) {
    work = extractAndMask(
      work,
      /(?<![A-Za-z0-9_])(?:v\d+\.\d+(?:\.\d+)?|\d+\.\d+\.\d+|[A-Z]{2,}[-_ ]?\d[A-Za-z0-9.-]*)(?![A-Za-z0-9_])/gu,
      buckets.model_codes,
      normOpts,
    );
  }

  // 8) Residual bare numbers
  if (ex.numbers_and_units || ex.currencies_and_percents) {
    work = extractAndMask(
      work,
      /(?<![A-Za-z0-9_.])\d[\d,]*(?:\.\d+)?(?![A-Za-z0-9_])/gu,
      buckets.bare_numbers,
      normOpts,
    );
  }

  // 9) Heuristic proper nouns (English/Latin script only)
  if (ex.capitalized_proper_nouns) {
    work = work.replace(
      /(?<![A-Za-z0-9_])[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+(?![A-Za-z0-9_])/gu,
      (m) => {
        const key = normalizeToken(m, normOpts);
        if (key) addToMap(buckets.capitalized_proper_nouns, key, m);
        return m.replace(/[^\n]/g, ' ');
      },
    );

    const singleRe = /(?<![A-Za-z0-9_])[A-Z][a-z]+(?:-[A-Z][a-z]+)*(?![A-Za-z0-9_-])/gu;
    for (const match of work.matchAll(singleRe)) {
      const value = match[0];
      const offset = match.index ?? 0;
      if (EN_STOPWORDS.has(value)) continue;
      if (isSentenceInitial(work, offset)) continue;
      const key = normalizeToken(value, normOpts);
      if (key) addToMap(buckets.capitalized_proper_nouns, key, value);
    }
  }

  // 10) All-caps acronyms -> warnings only (CEO, API, ... often legitimately rewritten
  //     into plain words). Keep as a signal, not a hard failure.
  if (ex.acronyms) {
    const acronymRe = /(?<![A-Za-z0-9_])[A-Z]{3,}(?![A-Za-z0-9_])/gu;
    for (const match of work.matchAll(acronymRe)) {
      const key = normalizeToken(match[0], normOpts);
      if (key) addToMap(buckets.acronyms, key, match[0]);
    }
  }

  return buckets;
}

function diffMaps(origMap, repMap) {
  const missing = [];
  const added = [];
  for (const [key, { count: oCount, sample }] of origMap.entries()) {
    const rCount = repMap.get(key)?.count ?? 0;
    if (rCount < oCount) missing.push({ token: sample, orig_count: oCount, repaired_count: rCount });
  }
  for (const [key, { count: rCount, sample }] of repMap.entries()) {
    const oCount = origMap.get(key)?.count ?? 0;
    if (rCount > oCount) added.push({ token: sample, orig_count: oCount, repaired_count: rCount });
  }
  return { missing, added };
}

function tokenizeForChangeRate(text, unit) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (unit === 'char') return [...clean];
  return clean.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];
}

function computeChangeRate(origText, repText, unit = 'char') {
  const a = tokenizeForChangeRate(origText, unit);
  const b = tokenizeForChangeRate(repText, unit);
  if (a.length === 0 && b.length === 0) return { ratio: 0, method: `${unit}-levenshtein` };
  if (a.length === 0 || b.length === 0) return { ratio: 1, method: `${unit}-levenshtein` };

  // Very large documents: fall back to a multiset Dice coefficient instead of O(n*m).
  if (a.length * b.length > 4_000_000) {
    const freqA = new Map();
    for (const t of a) freqA.set(t, (freqA.get(t) ?? 0) + 1);
    let overlap = 0;
    for (const t of b) {
      const c = freqA.get(t) ?? 0;
      if (c > 0) {
        overlap += 1;
        freqA.set(t, c - 1);
      }
    }
    const dice = (2 * overlap) / (a.length + b.length);
    return { ratio: Number((1 - dice).toFixed(4)), method: `${unit}-dice-fallback` };
  }

  const short = a.length <= b.length ? a : b;
  const long = a.length <= b.length ? b : a;
  let prev = new Uint32Array(short.length + 1);
  let curr = new Uint32Array(short.length + 1);
  for (let j = 0; j <= short.length; j++) prev[j] = j;
  for (let i = 1; i <= long.length; i++) {
    curr[0] = i;
    const li = long[i - 1];
    for (let j = 1; j <= short.length; j++) {
      const cost = li === short[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return {
    ratio: Number((prev[short.length] / Math.max(a.length, b.length)).toFixed(4)),
    method: `${unit}-levenshtein`,
  };
}

function buildReport(origRaw, repRaw, profile, extraTerms, options) {
  const orig = normalizeText(origRaw);
  const repaired = normalizeText(repRaw);

  const errors = [];
  const warnings = [];

  const origBuckets = extractAutoTokens(orig, profile.donot);
  const repBuckets = extractAutoTokens(repaired, profile.donot);

  const numericCategories = new Set([
    'dates_and_times',
    'currencies_and_percents',
    'numbers_and_units',
    'bare_numbers',
  ]);

  for (const category of Object.keys(origBuckets)) {
    const { missing, added } = diffMaps(origBuckets[category], repBuckets[category]);
    for (const item of missing) {
      const entry = { category, kind: 'missing', ...item };
      if (WARNING_CATEGORIES.has(category)) warnings.push(entry);
      else errors.push(entry);
    }
    if (numericCategories.has(category)) {
      for (const item of added) {
        const entry = { category, kind: 'added', ...item };
        if (options.failOnAdded || profile.donot.fail_on_added_numbers) errors.push(entry);
        else warnings.push(entry);
      }
    }
  }

  const allTerms = [
    ...profile.donot.terms.map((t) =>
      typeof t === 'string' ? { term: t, case_sensitive: true } : t,
    ),
    ...extraTerms.map((term) => ({ term, case_sensitive: true })),
  ];

  for (const t of allTerms) {
    if (!t.term) continue;
    const oCount = countPinnedTerm(orig, t.term, t.case_sensitive !== false);
    if (oCount === 0) continue;
    const rCount = countPinnedTerm(repaired, t.term, t.case_sensitive !== false);
    if (rCount < oCount) {
      errors.push({
        category: 'pinned_terms',
        kind: 'missing',
        token: t.term,
        orig_count: oCount,
        repaired_count: rCount,
      });
    }
  }

  const crCfg = profile.guardrails.change_rate;
  const cr = computeChangeRate(orig, repaired, crCfg.unit);
  let changeStatus = 'ok';
  if (cr.ratio > crCfg.hard_ceiling_ratio) changeStatus = 'exceeded';
  else if (cr.ratio > crCfg.warn_ratio) changeStatus = 'warn';

  const failed =
    errors.length > 0 ||
    changeStatus === 'exceeded' ||
    (options.strict && (warnings.length > 0 || changeStatus === 'warn'));

  return {
    status: failed ? 'FAIL' : 'PASS',
    change_rate: {
      ...cr,
      warn_ratio: crCfg.warn_ratio,
      hard_ceiling_ratio: crCfg.hard_ceiling_ratio,
      status: changeStatus,
    },
    summary: { errors: errors.length, warnings: warnings.length },
    errors,
    warnings,
  };
}

function formatTextReport(report) {
  const lines = [];
  const cr = report.change_rate;
  lines.push(`[${report.status}] Do-NOT verification`);
  lines.push(
    `Change rate: ${(cr.ratio * 100).toFixed(1)}% (${cr.method}) | warn=${(cr.warn_ratio * 100).toFixed(0)}% | ceiling=${(cr.hard_ceiling_ratio * 100).toFixed(0)}% [${cr.status}]`,
  );
  lines.push(`Errors: ${report.summary.errors} | Warnings: ${report.summary.warnings}`);
  if (report.errors.length > 0) {
    lines.push('\nErrors:');
    for (const e of report.errors) {
      lines.push(`  - [${e.category}] ${e.kind}: "${e.token}" (${e.orig_count} -> ${e.repaired_count})`);
    }
  }
  if (report.warnings.length > 0) {
    lines.push('\nWarnings:');
    for (const w of report.warnings) {
      lines.push(`  - [${w.category}] ${w.kind}: "${w.token}" (${w.orig_count} -> ${w.repaired_count})`);
    }
  }
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: {
      orig: { type: 'string' },
      repaired: { type: 'string' },
      profile: { type: 'string' },
      preset: { type: 'string' },
      'extra-terms': { type: 'string' },
      json: { type: 'boolean', default: false },
      strict: { type: 'boolean', default: false },
      'fail-on-added': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  });

  if (values.help || !values.orig || !values.repaired) {
    console.error(
      'Usage: node scripts/verify-donot.mjs --orig <file> --repaired <file> [--profile brand-profile.yml] [--preset <name>] [--extra-terms "a,b"] [--json] [--strict] [--fail-on-added]',
    );
    process.exit(values.help ? 0 : 2);
  }

  try {
    const userProfile = await loadProfile(values.profile);
    const rawProfile = mergeProfile(DEFAULT_PROFILE, userProfile, values.preset);
    rawProfile.donot.patterns = compilePatterns(rawProfile.donot.patterns);
    const origRaw = fs.readFileSync(path.resolve(values.orig), 'utf8');
    const repRaw = fs.readFileSync(path.resolve(values.repaired), 'utf8');
    const extraTerms = (values['extra-terms'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const report = buildReport(origRaw, repRaw, rawProfile, extraTerms, {
      strict: values.strict,
      failOnAdded: values['fail-on-added'],
    });

    if (values.json) console.log(JSON.stringify(report, null, 2));
    else console.log(formatTextReport(report));
    process.exit(report.status === 'PASS' ? 0 : 1);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }
}

main();
