# Human Craft — HUMANIZE YOUR AI

![Human Craft](docs/images/banner.png)

> Make AI-assisted **writing, UI design, and images** read as deliberate human craft —
> not as the statistical "default" a chat model spits out.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Built%20for-Claude%20Code-7C5CFF.svg)](https://code.claude.com/docs/en/plugins)
[![Version](https://img.shields.io/badge/version-0.2.0-2EC4D6.svg)](CHANGELOG.md)
[![Multi-AI](https://img.shields.io/badge/Also%20works%20in-Codex%20%7C%20Gemini%20%7C%20Copilot%20%7C%20Cursor-4A90D9.svg)](#ai-platform-support)

**🔍 [Try the free AI Slop Checker — KO · JA · EN, 100% in-browser](https://sovit79.github.io/human-craft/?utm_source=github&utm_medium=organic&utm_campaign=human-craft&utm_content=readme_top_v1)**

English · [한국어](#한국어)

---

## What this is (and is not)

When you let an AI write a paragraph or design a landing page, it drifts toward the
**center of its training distribution** — the most average, most-seen output. People call
that the *AI slop* look. In text it's `delve`/`tapestry`/"it's not just X, it's Y". In UI
it's the purple-to-indigo gradient, glassmorphism cards, Inter font, and a 2×2 bento grid.
In images it's waxy skin, six-fingered hands, and garbled signage.

**Human Craft** is a kit of Claude Code skills (also runnable from folder / CLI) that
*detect* those tells span-by-span and *repair* them — preserving your meaning, facts, and
intent — while removing the machine fingerprint. Since v0.2 it pairs the LLM skills with
**deterministic gates**: a Do-NOT token verifier, a writing tell scanner, a CSS/HTML slop
scanner, and a repo validator.

It is a **craft / quality tool**. It is **not**:

- an "Undetectable AI" detector-bypass service,
- a way to pass off AI work as human in academic, legal, or journalistic contexts where
  disclosure is required,
- a guarantee against any specific detector.

If a context requires you to disclose AI assistance, **disclose it.** See [`docs/ethics.md`](docs/ethics.md).

---

## What's new in v0.2

- **Router + slash command** — `humanize` router skill and `/human-craft:humanize` command, so
  the one-word trigger works in plugin mode too.
- **Deterministic Do-NOT gate** — `scripts/verify-donot.mjs` fails (exit 1) when a protected
  number, unit, date, quote, URL, code, model name, pinned term, or regex pattern changed, or
  when the change-rate ceiling is exceeded.
- **Scanners** — `scripts/scan-tells.mjs` (EN/KO/JA lexicon + rhythm metrics) and
  `scripts/slop-scan.mjs` (CSS/HTML design tells → `slop_score` + band).
- **`brand-profile.yml`** — pin your voice, banned patterns, Do-NOT terms, design tokens,
  image direction, and channel presets (schema + example + parity check).
- **Japanese language pack** (日本語) — taxonomy + rewriting playbook.
- **Taxonomy refresh** — W-M (copula avoidance & significance inflation), promoted candidates,
  Korean translationese syntax (KO-G), new design/image candidates.
- **Desktop pack regenerated** with unique file names, image skill included, and CI parity.
- **Fixed install** — valid marketplace manifest, corrected install commands, working links.

Full list: [`CHANGELOG.md`](CHANGELOG.md).

---

## Skills

| Skill | What it cleans | Languages | Reference taxonomy |
|---|---|---|---|
| `humanize` (router) | picks the right skill from your input | any | — |
| `humanize-writing` | Prose, posts, docs, emails | EN · 中文 · 日本語 · ES · AR · PT · 한국어 · any | [taxonomy](skills/humanize-writing/references/ai-tell-taxonomy.md) |
| `humanize-design` | Web/UI, landing pages, slide decks, HTML/CSS/React | Language-agnostic | [taxonomy](skills/humanize-design/references/design-slop-taxonomy.md) |
| `humanize-image` | Generated illustrations & photos — audit + fix brief | Language-agnostic | [taxonomy](skills/humanize-image/references/image-tell-taxonomy.md) |

Each skill follows the same loop: **detect → repair → verify (fidelity + naturalness) → grade.**

---

## The 4 principles (every skill obeys these)

1. **Intent is invariant.** Facts, numbers, units, proper nouns, direct quotes, brand rules, and the
   functional behavior of a design are preserved 100%. We change *how it reads/looks*, never
   *what it says or does*.
2. **Evidence-based, surgical edits.** We only touch spans/elements that a detector flagged.
   Un-flagged regions are left alone.
3. **Genre / brand stays.** A report doesn't become an essay; a B2B dashboard doesn't become a
   neobrutalist poster. We remove the *default*, not your *identity*.
4. **No over-editing.** Change-rate is monitored. Past a threshold (>30%) the skill warns; past a
   hard ceiling (>50%) it stops and asks you. A brand profile can tighten these numbers.

---

## Before / after (measured)

**Design** — `examples/design-before.html` → `examples/design-after.html`
(`slop-scan.mjs`: **22 heavy → 0 clean**; S1 10 → 0, S2 12 → 0).

<p align="center">
  <img src="docs/images/design-before.png" width="49%" alt="Before: purple gradient hero, Inter font, glass cards, emoji icons, bento grid">
  <img src="docs/images/design-after.png" width="49%" alt="After: serif editorial headlines, asymmetric layout, flat colors, 1px rules, real form labels">
</p>

**Writing** — `examples/writing-ko-before.md` → `examples/writing-ko-after.md`

```diff
- 오늘날의 빠르게 변화하는 세상에서, 우리 팀은 다양한 협업 도구를 활용하여 업무 효율을 향상시키고 있습니다.
+ 우리 팀은 협업 도구를 써서 업무 효율을 높이고 있습니다.
- 이 도구는 단순한 메신저가 아니라 하나의 업무 생태계입니다.
+ 이 도구는 메신저가 아니라 팀의 업무 환경입니다.
```

`scan-tells.mjs`: S1 4 → 0, S2 6 → 1 (rhythm heuristic). `verify-donot.mjs`: **PASS**,
change rate 47.4% (warn band), `3개월` and `42%` unchanged.

More samples and the image audit report: [`examples/`](examples/README.md).

---

## Installation

### Option 1 — Claude Code plugin (recommended, global)

```bash
claude plugin marketplace add sovit79/human-craft
claude plugin install human-craft@human-craft
```

Or inside a Claude Code session:

```
/plugin marketplace add sovit79/human-craft
/plugin install human-craft@human-craft
```

Open any project and the skills are available. Then type `humanize` or use the slash command
`/human-craft:humanize`.

### Option 2 — Clone and run from folder

Works with Claude Code, Codex, Gemini CLI, Cursor, Copilot:

```bash
git clone https://github.com/sovit79/human-craft.git
cd human-craft
```

Launch your AI **inside this folder**:

| Platform | Command |
|---|---|
| Claude Code | `claude` |
| OpenAI Codex | `codex` |
| Gemini CLI | `gemini` |
| Cursor / Windsurf | Open folder in IDE |
| GitHub Copilot | Open folder in VS Code with Copilot enabled |

### Option 3 — Copy skills to global Claude Code skills (manual)

```bash
cp -r skills/humanize-writing ~/.claude/skills/
cp -r skills/humanize-design ~/.claude/skills/
cp -r skills/humanize-image ~/.claude/skills/
cp -r skills/humanize ~/.claude/skills/
```

Then add the trigger routing to your global `~/.claude/CLAUDE.md`:

```markdown
## Human Craft skills
- Text / UI / image + "humanize / de-slop / AI 티 제거" → load the `humanize` skill
```

### Claude Desktop Projects

See [`desktop/SETUP.md`](desktop/SETUP.md) — prefixed flat files for writing / design / image.

---

## Usage (≈30 seconds after install)

### One word is enough

Paste or attach your content and just say **`humanize`** — the router picks the skill:

| What you paste / attach | Skill that runs |
|---|---|
| Text / prose / email / doc | `humanize-writing` |
| HTML / CSS / React / JSX code | `humanize-design` |
| Image (attach file) | `humanize-image` |

```
humanize

[paste your AI draft, code, or attach image]
```

Other phrases that work: *"de-slop this," "remove the AI tells," "kill the AI look," "AI 티 없애줘," "슬롭 제거해줘."*

### What you get back

1. **Detection** — every tell, located, categorized, severity-tagged.
2. **Repair** — meaning/behavior preserved, only the machine fingerprint removed.
3. **Verification** — a deterministic Do-NOT token check + change-rate result, a fidelity audit,
   and a naturalness re-scan.
4. **Output** — the cleaned version, a diff of key changes, a quality grade (A/B/C/D), and any
   residual tells. Artifacts land in `_workspace/{run-date-N}/` so runs never mix.

### If you don't like it

Just say so, in plain words:

- *"only fix this paragraph / this component"* — re-run on a span
- *"only the vocabulary tells"* / *"only the gradient and the font"* — one category
- *"lower the intensity"* — conservative pass, S1 only
- *"keep more of the original tone / brand"* — lower the change-rate ceiling
- *"do a second pass"* — polish the current result again

---

## Deterministic tools (optional, Node 18+)

The skills work without them, but Node gives you hard gates and faster first passes.

```bash
# 1) mechanical pre-scan of a draft (en / ko / ja built in; profile patterns for any)
node scripts/scan-tells.mjs --input draft.md --lang auto

# 2) CSS/HTML design tells → findings + slop_score + band
node scripts/slop-scan.mjs --input page.html --json

# 3) after repair: Did any protected token change? Is the change-rate over the ceiling?
node scripts/verify-donot.mjs --orig draft.md --repaired repaired.md --profile brand-profile.yml --json

# CLI wrapper (also works via npx after install)
npx human-craft check page.html
npx human-craft verify draft.md repaired.md --json

# repo checks used by CI
npm test && npm run validate
```

`verify-donot.mjs` exit codes: `0` pass · `1` fail (missing/changed protected token, or ceiling
exceeded) · `2` CLI/config error. `--strict` turns warnings into a failure; `--fail-on-added`
also fails when a number absent from the original appears.

Mechanical limits (on purpose): Korean proper nouns have no casing, so register must-keep names
in `donot.terms`; `중요한`/`重要`-style lexicon hits stay flagged even when used literally — the LLM
layer decides context. The scanners are a first pass, not the final grade.

---

## Brand profile (`brand-profile.yml`)

Copy [`brand-profile.example.yml`](brand-profile.example.yml) to `brand-profile.yml` at your
project root (or use the zero-dependency [`brand-profile.example.json`](brand-profile.example.json)).
The skills read it first; the scripts consume it too.

| Section | What it pins |
|---|---|
| `guardrails` | change-rate warn/ceiling, max passes, severities to fix, target grade |
| `donot` | extractor switches, pinned terms, custom regex patterns (run before numeric extraction) |
| `writing` | voice keywords, per-language banned patterns (s1/s2/s3 regex), preferred terms, few-shot samples, channel presets (`technical_doc`, `linkedin`, `cold_email`) |
| `design` | font/color/radius/spacing tokens, identity rules (must_keep / avoid), a11y minimum |
| `image` | visual direction, negative constraints, protected subjects |

Schema: [`schemas/brand-profile.schema.json`](schemas/brand-profile.schema.json) (Draft 2020-12).
`preset` in `verify-donot.mjs` applies the preset's `change_rate`; the remaining preset fields
(formality, fix_severities, sentence length, emoji policy) guide the LLM.

---

## Severity model

- **S1 — decisive.** One occurrence is enough to read as AI. Always removed.
  *(e.g. "It's not just a tool, it's a journey"; a six-fingered hand; a purple hero gradient.)*
- **S2 — strong.** Fine once or twice, a tell when stacked 3+ times.
  *(e.g. `Moreover` at sentence start; one glassmorphism card; `다양한`.)*
- **S3 — weak.** Only a problem when it co-occurs with other tells.

## Quality grades (after repair)

- **A** — 0 × S1, ≤2 × S2, big measurable improvement. Ship it.
- **B** — 0 × S1, ≤4 × S2. Good.
- **C** — 1–2 × S1 left, or 2+ over-editing signals. → run a 2nd pass.
- **D** — 3+ × S1, or heavy over-editing. → human review.

---

## Do-NOT list (never flagged, never altered)

**Writing:** numbers, units, dates · proper nouns, names, product/model names · text inside
direct quotation marks · legal/regulatory wording · necessary technical terms.

**Design:** functional behavior, routes, form logic · accessibility features (these get *added*,
never removed) · required brand tokens you've pinned · real data and real metrics.

**Image:** the subject's identity and the factual content of the scene · anything that would
change what the image *documents* · provenance metadata (C2PA / EXIF is reported, never stripped).

---

## Architecture

```
input  (text / design code / image)
   │
   ├─ [scanners]  scan-tells.mjs · slop-scan.mjs          (mechanical first pass, optional)
   ▼
[tell-detector]   span/element-level JSON report (category · severity)
   │
   ▼
[repairer]        finding-based surgical edit, change-rate monitored, brand profile enforced
   │
   ▼
[verify-donot]    deterministic gate: protected tokens · change-rate ceiling
   │              (exit 1 → roll back / re-fix before continuing)
   ▼
[parallel verification]
   ├─ [fidelity-auditor]    meaning/behavior equivalence checklist
   └─ [naturalness-reviewer] re-run detection: residual tells? over-editing?
   │
   ▼
[orchestrator]
   ├─ accept              → final + summary
   ├─ second pass         → up to 3 rounds
   ├─ rollback            → revert the offending edit
   └─ hold & report       → recommend human review
```

Inspired by [`epoko77-ai/im-not-ai`](https://github.com/epoko77-ai/im-not-ai) (Korean writing
humanizer) and the [revfactory/harness](https://github.com/revfactory/harness) agent pattern.
Human Craft generalizes the idea to **multiple languages, multiple modalities, and deterministic
gates**.

---

## AI platform support

| Platform | How it loads | Entry |
|---|---|---|
| Claude Code | Plugin (`skills/` + `commands/`) **or** run from folder | plugin manifest · `CLAUDE.md` |
| OpenAI Codex | Run from folder | `AGENTS.md` |
| Gemini CLI | Run from folder | `GEMINI.md` |
| GitHub Copilot | Open folder in VS Code | `.github/copilot-instructions.md` |
| Cursor / Windsurf | Open folder in IDE | `.cursorrules` |
| Claude Desktop | Projects upload pack | [`desktop/SETUP.md`](desktop/SETUP.md) |
| CLI / CI | `npx human-craft` (`check` / `verify`) | [`scripts/cli.mjs`](scripts/cli.mjs) |

All platforms use the same trigger phrases — one natural sentence is enough.

---

## Contributing & tests

Pattern additions, language packs, playbooks, and scanner rules are welcome — see
[`CONTRIBUTING.md`](CONTRIBUTING.md). CI runs `npm test` (node:test), `npm run validate`
(links, frontmatter, taxonomy IDs, desktop/skills sync, profile parity, version parity), and
`claude plugin validate` on the manifests.

```bash
npm test          # verifier + scanner + slop-scan tests on golden fixtures
npm run validate  # repo consistency checks
```

---

## Roadmap

- **v0.1** — three skills (writing, design, image); Claude Code plugin + Codex / Gemini / Copilot / Cursor support.
- **v0.2 (current)** — router + `/humanize` command; deterministic Do-NOT verifier; writing & design scanners; `brand-profile.yml` + schema; Japanese pack; taxonomy refresh (W-M, KO-G); CLI; examples; CI; Desktop pack regenerated.
- **v0.3** — more language packs (Français / Deutsch / हिन्दी); scanner coverage for all existing packs; optional video modality in `humanize-image`; eval fixtures for grades A–D.
- **v1** — `brand-profile` presets shipped per genre; GitHub Action that comments slop-scan diffs on PRs.
- **later** — optional web demo (paste → highlighted tells → diff); VS Code extension.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) to add a tell pattern or a language pack.

---

## From the same maker

- **[MySkill](https://myskill.cloud/?utm_source=github&utm_medium=organic&utm_campaign=myskill&utm_content=readme_human_craft_v1)** — one URL for your agent skills: served as Markdown + MCP (`llms.txt`), free to start.
- **[yt-llm-subtitle](https://sovit79.github.io/yt-llm-subtitle/?utm_source=github&utm_medium=organic&utm_campaign=yt-llm-subtitle&utm_content=readme_human_craft_v1)** — YouTube subtitle translation extension; the [cost calculator](https://sovit79.github.io/yt-llm-subtitle/calc/?utm_source=github&utm_medium=organic&utm_campaign=yt-llm-subtitle&utm_content=readme_human_craft_calc_v1) compares BYOK (0 KRW) with credit pricing. **[EN](https://sovit79.github.io/yt-llm-subtitle/en/?utm_source=humancraft&utm_medium=organic&utm_campaign=yt-llm-subtitle&utm_content=readme_en_v1)** — **$5 PayPal, 6,000 credits, 7-day refund** (no Korean payment method needed).
- **Coming soon:** **n8n Telegram Bot Pack ($19)** — 3 bots + setup guide; waitlist/page link once live and UTM-ready.
- *Paid products from the same maker (yt-llm-subtitle and n8n Telegram Bot Pack) — not affiliate links or third-party recommendations.*

---

## License & ethics

MIT (code & taxonomies). The taxonomies are free for research and education.
This tool exists to improve craft, not to deceive. Read [`docs/ethics.md`](docs/ethics.md) before
using it anywhere disclosure matters.

---

<a name="한국어"></a>
## 한국어

![Human Craft](docs/images/banner.png)

AI에게 글을 쓰게 하거나 화면을 디자인하게 하면, 결과물은 학습 데이터의 **평균값(가장 흔한 출력)**
으로 수렴합니다. 사람들은 이걸 *AI 슬롭(slop)* 이라고 부릅니다. 글에서는 `delve`·"~할 수 있다"·
"단순한 X가 아니라 Y다" 같은 말투, UI에서는 보라→남색 그라데이션·글래스모피즘 카드·Inter 폰트·
2×2 벤토 그리드, 이미지에서는 밀랍 같은 피부·손가락 6개·뭉개진 글씨가 그 정체입니다.

**Human Craft** 는 그 "AI 티"를 **스팬(구간) 단위로 탐지하고, 의미·사실·의도를 100% 보존한 채
기계 지문만 제거**하는 Claude Code 스킬 모음입니다. 글·디자인·이미지 3개 모달리티를 다룹니다.
v0.2부터는 LLM 스킬 옆에 **결정론적 검증기**(Do-NOT 토큰 검증, 글/AI 티 스캐너, CSS 슬롭 스캐너,
레포 검증)를 함께 씁니다.

### 무엇이 아닌가
- "AI 탐지기 우회(Undetectable AI)" 도구가 **아닙니다.**
- 학술·법률·저널리즘처럼 **공개 의무가 있는 상황에서 AI 사용을 숨기는 용도가 아닙니다.**
- 특정 탐지기를 통과시켜 준다는 **보장도 없습니다.**

공개가 필요한 자리라면 **AI 사용 사실을 밝히세요.** ([`docs/ethics.md`](docs/ethics.md))

### 4대 철칙
1. **의도 불변** — 사실·수치·단위·고유명사·직접 인용·브랜드 규칙·디자인의 기능은 100% 보존.
2. **근거 기반 수술적 수정** — 탐지된 구간/요소만 수정.
3. **장르·브랜드 유지** — 리포트를 에세이로, B2B 대시보드를 포스터로 바꾸지 않음.
4. **과윤문 금지** — 변경률 30% 초과 시 경고, 50% 초과 시 중단 후 확인.

### 지원 언어 (글쓰기 스킬)

영어(EN) · 중국어 간체(中文) · 일본어(日本語) · 스페인어(ES) · 아랍어(AR) · 포르투갈어/브라질(PT) · **한국어(KO)**

### 설치 방법

**방법 1 — Claude Code 플러그인 (권장, 글로벌)**
```bash
claude plugin marketplace add sovit79/human-craft
claude plugin install human-craft@human-craft
```
세션 안에서는 `/plugin marketplace add sovit79/human-craft` → `/plugin install human-craft@human-craft`.

**방법 2 — 클론 후 폴더 안에서 실행**
```bash
git clone https://github.com/sovit79/human-craft.git
cd human-craft
claude   # 또는 codex / gemini / Cursor로 열기
```

**방법 3 — Claude Desktop Projects**: [`desktop/SETUP.md`](desktop/SETUP.md) 참고.

### 사용법

글/코드/이미지를 붙여넣고 **`humanize`** 한 단어면 됩니다. 타입 자동 감지(플러그인에서는 `/human-craft:humanize`도 가능):

| 붙여넣은 것 | 실행되는 스킬 |
|---|---|
| 글 / 이메일 / 문서 | `humanize-writing` |
| HTML / CSS / React 코드 | `humanize-design` |
| 이미지 첨부 | `humanize-image` |

결과: **탐지 리포트 → 수정본 → 검증(Do-NOT 게이트 + 의미 보존 + 자연도) → 등급(A/B/C/D)**

### 직접 써보는 스크립트 (Node 18+)

```bash
node scripts/scan-tells.mjs --input draft.md --lang auto        # AI 티 1차 스캔 (en/ko/ja)
node scripts/slop-scan.mjs --input page.html --json             # 디자인 슬롭 점수
node scripts/verify-donot.mjs --orig draft.md --repaired fixed.md --profile brand-profile.yml
```

예시 실측: `examples/writing-ko-before.md` → `after` — AI 티 S1 4→0, S2 6→1,
`verify-donot` PASS(변경률 47.4%, `3개월`·`42%` 보존). `examples/design-before.html` →
`design-after.html` — slop_score **22(heavy) → 0(clean)**.

### 브랜드 프로필

[`brand-profile.example.yml`](brand-profile.example.yml)을 프로젝트 루트에 `brand-profile.yml`로
복사하면 목소리·금지 패턴·Do-NOT 용어·디자인 토큰·이미지 방향·채널별 프리셋이 기본값을 덮어씁니다.
스키마: [`schemas/brand-profile.schema.json`](schemas/brand-profile.schema.json).

### 더 보기
- [`examples/`](examples/README.md) — 글·디자인·이미지 전후 예시와 실측 수치
- [`CHANGELOG.md`](CHANGELOG.md) — v0.2 변경점
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — 패턴·언어팩·스캐너 규칙 추가 방법
- [`desktop/SETUP.md`](desktop/SETUP.md) — Claude Desktop 프로젝트 설치

### 같은 제작자의 도구
- **[MySkill](https://myskill.cloud/?utm_source=github&utm_medium=organic&utm_campaign=myskill&utm_content=readme_human_craft_v1)** — 에이전트 스킬을 URL 하나로 공유하는 개인 스킬 서버(Markdown + MCP, 무료로 시작).
- **[yt-llm-subtitle](https://sovit79.github.io/yt-llm-subtitle/?utm_source=github&utm_medium=organic&utm_campaign=yt-llm-subtitle&utm_content=readme_human_craft_v1)** — 유튜브 자막 번역 확장. [비용 계산기](https://sovit79.github.io/yt-llm-subtitle/calc/?utm_source=github&utm_medium=organic&utm_campaign=yt-llm-subtitle&utm_content=readme_human_craft_calc_v1)에서 내 API 키(0원)와 크레딧 요금을 비교.
- **[AI Slop Checker](https://sovit79.github.io/human-craft/?utm_source=github&utm_medium=organic&utm_campaign=human-craft&utm_content=readme_human_craft_v1)** — 브라우저에서 AI 틀(슬롭) 점수를 매기는 무료 페이지 (KO · JA · EN).

이 레포는 [`epoko77-ai/im-not-ai`](https://github.com/epoko77-ai/im-not-ai)(한글 글 특화)와
[revfactory/harness](https://github.com/revfactory/harness) 아키텍처에서 영감을 받아,
**다국어 · 다중 모달리티 · 결정론적 게이트**로 일반화한 프로젝트입니다.

---

Built with [Claude Code](https://code.claude.com/).

---
<a name="sponsor"></a>
## ☕ 후원 (Solana)

```
7ezFFRe8fvEPPFySXcgUZoh9sHWN7De7gDCEVceVgDGm
```

SOL·USDC·USDT 모두 이 주소 하나로 받는다 (SPL 네트워크). **SPL 외 네트워크로 보내면 회수 불가**이며, 이 주소와 다른 주소를 요구하는 사람은 전부 사기다. 유료 앱은 스토어 구매가 가장 좋은 후원, 코인은 그 다음이다.
