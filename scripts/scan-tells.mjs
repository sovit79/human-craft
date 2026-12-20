#!/usr/bin/env node
/**
 * Human Craft — writing tell scanner (mechanical layer).
 *
 * Finds lexicon / regex-level AI tells and basic rhythm metrics, emitting the same findings
 * JSON the humanize-writing skill uses. Context-dependent tells (balance, absence, meaning)
 * stay with the LLM detector.
 *
 * Usage:
 *   node scripts/scan-tells.mjs --input draft.md [--lang en|ko|ja|zh|es|ar|pt|auto]
 *     [--profile brand-profile.yml|json] [--json]
 *
 * Exit codes: 0 scanned · 2 CLI / input error
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const EN_A_S2 = 'delve tapestry testament underscore leverage realm landscape navigate foster harness elevate unlock embark robust seamless vibrant bustling meticulous intricate multifaceted nuanced comprehensive pivotal crucial'.split(' ');
const EN_A_S3 = ['plethora', 'myriad', 'paradigm', 'beacon', 'treasure trove', 'game-changer', 'cutting-edge', 'state-of-the-art', 'holistic', 'synergy', 'ecosystem'];
const EN_B_S1 = ["in today's fast-paced world", 'in the ever-evolving landscape of', 'when it comes to', 'look no further', 'rest assured'];
const EN_B_S2 = ["it's important to note that", "it's worth noting that", 'needless to say', 'at the end of the day', 'that being said', "let's dive in", "let's delve into", 'buckle up', "here's the thing", 'the truth is', 'the bottom line is'];
const EN_E = ['Moreover', 'Furthermore', 'Additionally', 'However', 'Therefore', 'Consequently', 'Thus', 'Notably', 'In addition'];
const EN_F = ['On the one hand', 'On the other hand', 'There are pros and cons', 'This can vary depending on', 'It depends on several factors'];
const EN_G = ['In conclusion', 'In summary', 'Ultimately', 'All in all', 'To sum up'];
const EN_K = ['Absolutely!', 'Great question!', "I'd be happy to", 'Sure thing!', "Let's dive in", "Let's get started", 'Dive into the world of'];

const KO_A_S1 = ['다양한', '효과적인', '중요한', '필요한'];
const KO_A_S2_STEMS = ['탐색하', '활용하', '구현하', '최적화하', '향상시키', '고려하', '제공하'];
const KO_A_S3 = ['패러다임', '시너지', '홀리스틱', '에코시스템'];
const KO_B_S1 = ['오늘날의 빠르게 변화하는 세상에서', '현대 사회에서', '4차 산업혁명 시대에', '디지털 전환의 시대에'];
const KO_B_S2 = ['주목할 만한 점은', '중요한 것은', '간과할 수 없는 사실은'];
const KO_D_START = ['또한', '그러나', '따라서', '더불어', '이와 함께', '아울러', '이처럼', '이를 통해', '이러한 관점에서'];
const KO_F = ['결론적으로', '정리하면', '요약하자면', '마지막으로', '종합해보면'];

const JA_A_S2 = ['活用', '実現', '向上', '最適化', '促進', '強化', '支援', '提供', '包括的', '多様な', '効果的', '重要', '不可欠', '鍵となる', 'シームレス', 'ロバスト', '革新的'];
const JA_A_S3 = ['パラダイム', 'シナジー', 'エコシステム', 'ホリスティック', 'エンパワー'];
const JA_B_S1 = ['現代社会において', 'が進む中で', 'の時代において', '重要性が高まっています', 'ビジネス環境が急速に変化する中'];
const JA_B_S2 = ['本記事では', 'について見ていきましょう', 'まず初めに', '結論から言うと'];
const JA_D_START = ['さらに', 'また', 'したがって', 'しかしながら', '加えて', '一方で', 'このように', 'これにより', 'その結果として'];
const JA_F = ['結論として', 'まとめると', '以上のように', '最後に', '総じて'];

const EMOJI_RE = /(?![©®™])\p{Extended_Pictographic}/gu;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeWord(s) {
  return escapeRegExp(s).replace(/\s+/g, '\\s+');
}

function findRegex(text, re, id, severity, note, fix, out, maxPerPattern = 20) {
  let n = 0;
  for (const m of text.matchAll(re)) {
    if (n >= maxPerPattern) break;
    const start = m.index ?? 0;
    const value = m[0];
    if (!value.trim()) continue;
    out.push({
      id,
      severity,
      span: { start, end: start + value.length },
      text: value.replace(/\s+/g, ' ').trim(),
      note,
      fix_direction: fix,
    });
    n += 1;
  }
}

function findPhrases(text, phrases, id, severity, note, fix, out) {
  const sorted = [...phrases].sort((a, b) => b.length - a.length);
  const re = new RegExp(`(?:${sorted.map(escapeWord).join('|')})`, 'giu');
  findRegex(text, re, id, severity, note, fix, out);
}

function detectLang(text) {
  const len = [...text].length || 1;
  const hangul = (text.match(/[\uAC00-\uD7A3]/g) || []).length;
  const kana = (text.match(/[\u3040-\u30FF]/g) || []).length;
  const cjk = (text.match(/[\u4E00-\u9FFF]/g) || []).length;
  if (hangul / len > 0.05) return 'ko';
  if (kana / len > 0.02) return 'ja';
  if (cjk / len > 0.05) return 'zh';
  return 'en';
}

function maskFences(text) {
  return text.replace(/```[\s\S]*?```/gu, (m) => m.replace(/[^\n]/g, ' '));
}

function splitSentences(text) {
  const out = [];
  let start = 0;
  const re = /[.!?。！？]+(?:\s+|$)|[.!?。！？]+(?=[“"'「（(\p{Lu}\uAC00-\uD7A3])|\n+/gu;
  let m;
  while ((m = re.exec(text)) !== null) {
    const end = m.index + m[0].length;
    const chunk = text.slice(start, end);
    if (chunk.trim().length > 0) out.push({ start, end, text: chunk.trim() });
    start = end;
    if (m[0].length === 0) re.lastIndex += 1;
  }
  if (start < text.length && text.slice(start).trim()) out.push({ start, end: text.length, text: text.slice(start).trim() });
  return out;
}

function sentenceLength(s) {
  if (/[\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7A3]/.test(s)) {
    // CJK / Hangul: count characters excluding spaces and punctuation
    return (s.match(/[\p{L}\p{N}]/gu) || []).length;
  }
  return (s.match(/[A-Za-z0-9'’-]+/g) || []).length;
}

function stats(nums) {
  if (nums.length === 0) return { mean: 0, cv: 0 };
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const varr = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
  const sd = Math.sqrt(varr);
  return { mean: Number(mean.toFixed(2)), cv: Number((mean === 0 ? 0 : sd / mean).toFixed(3)) };
}

function scanEnglish(text, out) {
  findPhrases(text, EN_A_S2, 'W-A', 'S2', 'AI-default vocabulary', 'use the plain spoken word or cut the empty modifier', out);
  findPhrases(text, EN_A_S3, 'W-A', 'S3', 'AI-default vocabulary (weak)', 'replace or cut if it clusters', out);
  findPhrases(text, EN_B_S1, 'W-B', 'S1', 'stock opener', 'delete the runway; start on the first real idea', out);
  findPhrases(text, EN_B_S2, 'W-B', 'S2', 'stock phrase / opener', 'delete the phrase; the sentence stands without it', out);
  findPhrases(text, EN_K, 'W-K', 'S1', 'assistant voice', 'delete; authored prose does not address the reader like a chat reply', out);
  findPhrases(text, EN_G, 'W-G', 'S2', 'conclusion label', 'cut the label; end on the last real point', out);
  findPhrases(text, EN_F, 'W-F', 'S2', 'reflexive hedging / view from nowhere', 'commit to a side or state the one real uncertainty', out);

  // W-C negative antithesis
  findRegex(
    text,
    /\b(?:it|this|that|they)(?:'s| is| are)?\s+not\s+(?:just|only|merely)\s+[^.!?\n]{1,70}?(?:,\s*)?(?:it'?s|they'?re|but)\s+[^.!?\n]{1,70}/giu,
    'W-C', 'S1', 'not-just-X-it\'s-Y antithesis', 'state the claim directly; pick the half that is true', out,
  );
  findRegex(text, /\bmore than just (?:a|an|the)\b[^.!?\n]{0,60}/giu, 'W-C', 'S1', 'more-than-just construction', 'state the claim directly', out);

  // W-M copula avoidance + significance inflation
  findRegex(
    text,
    /\b(?:serves|stands|acts|functions)\s+as\b/giu,
    'W-M', 'S2', 'copula avoidance (serves/stands/acts as)', 'use "is" or name what the thing does', out,
  );
  findRegex(
    text,
    /\b(?:plays? a (?:pivotal|vital|key|crucial|significant) role|underscores? the importance|marks? a significant milestone|reflects? a broader|highlights? the (?:vital|key) role|cannot be overstated)\b/giu,
    'W-M', 'S2', 'significance inflation', 'name the concrete effect or number instead of inflating importance', out,
  );

  // W-D rule of three (approximate: "a, b, and c" triples)
  const tripleRe = /\b[\p{L}'’-]+,\s+[\p{L}'’-]+,\s+and\s+[\p{L}'’-]+\b/giu;
  let triples = 0;
  for (const m of text.matchAll(tripleRe)) {
    triples += 1;
    if (triples <= 8) {
      const start = m.index ?? 0;
      out.push({
        id: 'W-D', severity: 'S2',
        span: { start, end: start + m[0].length },
        text: m[0], note: 'rule-of-three list (approximate count; verify context)',
        fix_direction: 'break the triple: cut to two, expand to four, or vary with the next paragraph',
      });
    }
  }

  // W-E sentence-initial connectives
  for (const s of splitSentences(text)) {
    const m = s.text.match(/^(Moreover|Furthermore|Additionally|However|Therefore|Consequently|Thus|Notably|In addition)\b[,\s]/);
    if (m) {
      out.push({
        id: 'W-E', severity: 'S2',
        span: { start: s.start, end: s.start + m[0].length },
        text: m[0].trim(), note: 'sentence-initial connective',
        fix_direction: 'delete it; use "and / but / so" or start a new sentence',
      });
    }
  }

  // W-I bullets shaped like **Keyword:** ...
  for (const m of text.matchAll(/^\s*[-*]\s+\*\*[^*\n]+\*\*\s*[:—]/gmu)) {
    const start = m.index ?? 0;
    out.push({
      id: 'W-I', severity: 'S2',
      span: { start, end: start + m[0].length },
      text: m[0].trim(), note: 'bolded-keyword bullet (canned list)',
      fix_direction: 'convert parallel-less bullets back to prose',
    });
  }
  findRegex(text, /\b(?:Firstly|Secondly|Thirdly)\b[,\s]/gu, 'W-I', 'S3', 'numbered opener', 'use "first / then / finally" or nothing', out);

  // W-J emoji and em-dash clusters
  const emojiMatches = [...text.matchAll(EMOJI_RE)];
  for (const m of emojiMatches) {
    const start = m.index ?? 0;
    const lineStart = text.lastIndexOf('\n', start) + 1;
    const before = text.slice(lineStart, start).trim();
    const severity = /^(#{1,6}\s*|\s*[-*]|$)/.test(before) || /^\s*$/.test(text.slice(lineStart, start)) ? 'S1' : 'S2';
    out.push({
      id: 'W-J', severity,
      span: { start, end: start + m[0].length },
      text: m[0], note: 'decorative emoji',
      fix_direction: 'strip decorative emoji; keep only when the medium uses them',
    });
  }
  const dashCount = (text.match(/—/g) || []).length;
  if (dashCount >= 3) {
    let found = 0;
    for (const m of text.matchAll(/—/g)) {
      if (found >= 10) break;
      const start = m.index ?? 0;
      out.push({
        id: 'W-J', severity: 'S2',
        span: { start, end: start + 1 },
        text: '—', note: `em-dash (${dashCount} in text)`,
        fix_direction: 'replace most with a comma, period, or parentheses; keep at most one per few paragraphs',
      });
      found += 1;
    }
  }
  findRegex(text, /→/gu, 'W-J', 'S2', 'arrow in prose', 'replace with words or a period', out, 8);

  // W-H rhythm (sentence length CV)
  const sentences = splitSentences(text).filter((s) => sentenceLength(s.text) >= 3);
  const lens = sentences.map((s) => sentenceLength(s.text));
  const { mean, cv } = stats(lens);
  if (lens.length >= 6 && cv < 0.3) {
    out.push({
      id: 'W-H', severity: 'S2',
      span: { start: 0, end: 0 },
      text: `sentence_length_cv=${cv} over ${lens.length} sentences`,
      note: 'low sentence-length variance (uniform rhythm)',
      fix_direction: 'add a very short sentence or fragment next to a long one; vary openings',
    });
  }

  return { sentences: lens.length, avgSentenceLen: mean, sentenceLengthCv: cv, triples, emDashes: dashCount, emoji: emojiMatches.length };
}

function scanKorean(text, out) {
  findPhrases(text, KO_A_S1, 'KO-A', 'S1', 'empty Korean modifier', 'delete when the noun speaks for itself', out);
  findRegex(text, new RegExp(`(?:${KO_A_S2_STEMS.join('|')})`, 'gu'), 'KO-A', 'S2', 'formal Korean verb', 'use 쓰다/만들다/높이다/주다 in spoken register', out);
  findPhrases(text, KO_A_S3, 'KO-A', 'S3', 'loanword buzzword', 'replace or cut if it clusters', out);
  findPhrases(text, KO_B_S1, 'KO-B', 'S1', 'translationese opener', 'delete the opener; start on the first real idea', out);
  findPhrases(text, KO_B_S2, 'KO-B', 'S2', 'stock opener', 'delete; the next sentence is the opening', out);
  findRegex(text, /단순한\s+[^.!?\n]{1,30}?(?:이|가)\s+아니라/gu, 'KO-C', 'S1', "'단순한 X가 아니라 Y' antithesis", 'pick the one true claim and state it directly', out);
  findRegex(text, /뿐만\s*아니라/gu, 'KO-C', 'S1', "'X뿐만 아니라 Y도' antithesis", 'reduce to the one that matters most', out);
  findPhrases(text, KO_D_START, 'KO-D', 'S2', 'connective overuse', 'delete; the next sentence usually stands alone', out);
  findRegex(text, /(?:첫째|둘째|셋째|넷째|첫\s*번째|두\s*번째|세\s*번째)(?:로|는)?[,\s]/gu, 'KO-D', 'S1', 'stacked enumeration', 'use prose flow or first/then/finally once', out);
  findRegex(text, /(?:하는\s*것이\s*중요합니다|할\s*필요가\s*있습니다|해야\s*합니다|하는\s*것이\s*가능합니다)/gu, 'KO-E', 'S2', 'formal ending default', 'vary endings and match the register (~요 vs ~습니다)', out);
  findPhrases(text, KO_F, 'KO-F', 'S2', 'conclusion label', 'delete; end on the last real point', out);
  findRegex(text, /이것이\s*바로\s*[^.!?\n]{1,40}\s*이유입니다/gu, 'KO-F', 'S1', 'wrap-up moral sentence', 'delete; the argument already made the case', out);
  findRegex(text, /(?:에\s*대해(?:서)?|에\s*있어서|를\s*통해|에\s*의해|라는\s*점에서|와?\s*관련하여)/gu, 'KO-G', 'S2', 'translationese syntax', 'use a particle or active verb instead', out);

  const sentences = splitSentences(text).filter((s) => sentenceLength(s.text) >= 3);
  const lens = sentences.map((s) => sentenceLength(s.text));
  const { mean, cv } = stats(lens);
  if (lens.length >= 6 && cv < 0.3) {
    out.push({
      id: 'W-H', severity: 'S2', span: { start: 0, end: 0 },
      text: `sentence_length_cv=${cv} over ${lens.length} sentences`,
      note: 'low sentence-length variance (uniform rhythm)',
      fix_direction: 'add a short sentence or fragment; vary openings',
    });
  }
  return { sentences: lens.length, avgSentenceLen: mean, sentenceLengthCv: cv };
}

function scanJapanese(text, out) {
  findPhrases(text, JA_A_S2, 'JA-A', 'S2', 'business Japanese vocabulary', 'use 使う/作る/上げる and name the action', out);
  findPhrases(text, JA_A_S3, 'JA-A', 'S3', 'katakana buzzword', 'replace or cut if it clusters', out);
  findPhrases(text, JA_B_S1, 'JA-B', 'S1', 'stock opener', 'delete; start on the first real point', out);
  findPhrases(text, JA_B_S2, 'JA-B', 'S2', 'stock opener', 'delete the phrase', out);
  findRegex(text, /単なる[^。！？\n]{1,20}ではなく/gu, 'JA-C', 'S1', "'単なるXではなく' antithesis", 'state the claim directly', out);
  findRegex(text, /にとどまらず/gu, 'JA-C', 'S1', "'〜にとどまらず' antithesis", 'state the claim directly', out);
  findPhrases(text, JA_D_START, 'JA-D', 'S2', 'connective overuse', 'delete; the next sentence usually stands alone', out);
  findRegex(text, /(?:第一に|第二に|第三に|一つ目|二つ目|三つ目)/gu, 'JA-D', 'S1', 'stacked enumeration', 'use paragraph flow or まず/次に/最後に once', out);
  findRegex(text, /(?:することが重要です|する必要があります|することが求められます|と言えるでしょう|ではないでしょうか)/gu, 'JA-E', 'S2', 'register / hedge default', 'use a direct ending; do not hedge every claim', out);
  findPhrases(text, JA_F, 'JA-F', 'S2', 'conclusion label', 'delete; end on the last real point', out);
  findRegex(text, /[^。\n]{1,30}が重要であることが分かります/gu, 'JA-F', 'S1', 'wrap-up moral sentence', 'delete the whole sentence', out);

  const sentences = splitSentences(text).filter((s) => sentenceLength(s.text) >= 3);
  const lens = sentences.map((s) => sentenceLength(s.text));
  const { mean, cv } = stats(lens);
  return { sentences: lens.length, avgSentenceLen: mean, sentenceLengthCv: cv };
}

function scanProfilePatterns(text, profile, lang, out) {
  const banned = profile?.writing?.banned_patterns?.[lang];
  if (banned && typeof banned === 'object') {
    for (const sev of ['s1', 's2', 's3']) {
      for (const pattern of banned[sev] ?? []) {
        let re;
        try {
          re = new RegExp(pattern, 'gu');
        } catch (err) {
          throw new Error(`Invalid writing.banned_patterns.${lang}.${sev} regex "${pattern}": ${err.message}`);
        }
        findRegex(text, re, `PROFILE-${lang.toUpperCase()}-${sev.toUpperCase()}`, sev.toUpperCase(), 'brand-profile banned pattern', 'rewrite per the brand voice', out, 30);
      }
    }
  }
  for (const t of profile?.writing?.preferred_terms ?? []) {
    if (!t?.replace || !t?.locale || (t.locale !== lang && !lang.startsWith(t.locale))) continue;
    const re = new RegExp(escapeWord(t.replace), 'giu');
    findRegex(text, re, 'PROFILE-TERM', 'S3', `preferred term: use "${t.with}"`, `replace with "${t.with}"`, out, 20);
  }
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
      throw new Error('Reading a YAML profile needs the "yaml" package (npm install --save-dev yaml) or a .json profile.');
    }
  }
  throw new Error(`Unsupported profile extension: ${ext}`);
}

async function main() {
  const { values } = parseArgs({
    options: {
      input: { type: 'string' },
      lang: { type: 'string', default: 'auto' },
      profile: { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  });
  if (values.help || !values.input) {
    console.error('Usage: node scripts/scan-tells.mjs --input <file> [--lang auto|en|ko|ja|zh] [--profile brand-profile.yml] [--json]');
    process.exit(values.help ? 0 : 2);
  }
  try {
    const raw = fs.readFileSync(path.resolve(values.input), 'utf8').replace(/\r\n?/g, '\n').normalize('NFC');
    const text = maskFences(raw);
    const profile = await loadProfile(values.profile);
    const lang = values.lang === 'auto' ? detectLang(text) : values.lang;
    const findings = [];
    let metrics = { sentences: 0, avgSentenceLen: 0, sentenceLengthCv: 0 };
    if (lang === 'en') metrics = scanEnglish(text, findings);
    else if (lang === 'ko') metrics = scanKorean(text, findings);
    else if (lang === 'ja') metrics = scanJapanese(text, findings);
    // zh / es / ar / pt: mechanical lexicon is not built in yet (taxonomy packs exist).
    scanProfilePatterns(text, profile, lang, findings);

    findings.sort((a, b) => a.span.start - b.span.start || a.id.localeCompare(b.id));
    const counts = { S1: 0, S2: 0, S3: 0 };
    for (const f of findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;

    const report = {
      tool: 'scan-tells',
      language: lang,
      findings,
      metrics: {
        ...metrics,
        decorative_emoji: (text.match(EMOJI_RE) || []).length,
        em_dashes: (text.match(/—/g) || []).length,
      },
      counts,
    };

    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`[scan-tells] lang=${lang} findings=${findings.length} (S1 ${counts.S1} / S2 ${counts.S2} / S3 ${counts.S3})`);
      for (const f of findings) console.log(`  ${f.severity} ${f.id} @${f.span.start}: ${JSON.stringify(f.text)} — ${f.note}`);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }
}

main();
