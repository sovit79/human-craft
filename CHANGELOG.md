# Changelog

All notable changes to Human Craft are documented here. Versioning follows
[Semantic Versioning](https://semver.org/).

## [0.2.0] — 2026-12-20

### Fixed

- **Plugin/ marketplace manifests** — `.claude-plugin/marketplace.json` now follows the marketplace
  schema (`name`, `owner`, `plugins[{name, source}]`); `claude plugin validate .` passes.
  `.claude-plugin/plugin.json` gains `version`, `displayName`, `license`, `keywords`, and an
  object `author`; `claude plugin validate .claude-plugin/plugin.json` passes.
- **README install commands** — replaced the invalid `claude plugin install <url>` with
  `claude plugin marketplace add sovit79/human-craft` + `claude plugin install human-craft@human-craft`
  (and the `/plugin` equivalents).
- **Broken relative links** in `ai-tell-taxonomy.md` and `image-tell-taxonomy.md` (one `../` too
  many) now resolve to `CONTRIBUTING.md` / `docs/ethics.md`.
- **Desktop pack** regenerated from `skills/` with unique prefixed filenames
  (`writing-*`, `design-*`, `image-*`), the missing image skill added, and `SETUP.md` updated.

### Added

- **Router skill + slash command** — `skills/humanize/SKILL.md` routes text / UI / image to the
  right skill; `commands/humanize.md` adds `/human-craft:humanize`. The router works in plugin
  mode where a plugin-root `CLAUDE.md` is not loaded.
- **`scripts/verify-donot.mjs`** — deterministic Do-NOT preservation and change-rate verifier.
  Protected: numbers/units, dates, currencies/percents, direct quotes, URLs/emails/inline code,
  model/standard codes, pinned terms, custom regex patterns. Exit 0/1/2; `--strict`,
  `--fail-on-added`, `--preset`, `--json`. Change-rate defaults aligned to the skills (30% warn /
  50% ceiling).
- **`scripts/scan-tells.mjs`** — writing scanner for EN/KO/JA lexicon + rhythm metrics + brand
  profile `banned_patterns` / `preferred_terms`. Emits the skill's findings JSON shape.
- **`scripts/slop-scan.mjs`** — CSS/HTML design scanner (gradient, Inter, glassmorphism,
  `rounded-xl` count, colored left-border card, emoji icons, motion, bento/lorem/fake-metric
  hints, placeholder-only input) → findings + `slop_score` + band.
- **`scripts/validate-repo.mjs`** — JSON validity, SKILL.md frontmatter (name/description length),
  taxonomy ID uniqueness, relative links, `.claude/skills` parity, `desktop/` parity,
  brand-profile YAML/JSON parity, version parity, required files.
- **`scripts/sync-desktop.mjs`** — regenerates `desktop/` from `skills/` (also `--check` for CI).
- **`scripts/cli.mjs`** — `human-craft check <file>` and `human-craft verify <orig> <repaired>`
  (also `bin`: `human-craft`).
- **`brand-profile.example.yml` / `.json`** + `schemas/brand-profile.schema.json` (Draft 2020-12):
  guardrails, Do-NOT terms/patterns, voice, banned patterns, preferred terms, few-shot samples,
  channel presets, design tokens/identity rules, image direction.
- **Japanese language pack** — `references/lang/ja/ai-tell-taxonomy.md` (JA-A … JA-F) and
  `references/lang/ja/rewriting-playbook.md`. Registered in the skill table, README, entry files.
- **Taxonomy updates** — new W-M (copula avoidance & significance inflation); promoted
  "Here's the thing / The truth is" to W-B S2 and curly quotes to W-J S3; new KO-G translationese
  syntax; new design candidates (monospace eyebrow, dot-grid, noise overlay, sticky glass navbar,
  uniform spacing).
- **Image skill** — `references/fix-brief-template.md` (findings JSON, fix-first list, re-prompt
  kit, provenance commands `exiftool -G1 -a` / `c2patool`); "humanize this image" trigger.
- **Examples** — `examples/writing-{ko,en}-{before,after}.md`, `examples/design-{before,after}.html`,
  `examples/image-audit-example.md`, `examples/README.md` with measured results.
- **Docs images** — `docs/images/banner.png`, `design-before.png`, `design-after.png`.
- **Tests** — `node:test` suites for the verifier, writing scanner, and design scanner.
- **CI** — `.github/workflows/ci.yml` runs tests, repo validation, schema validation, and
  `claude plugin validate`.
- **`CITATION.cff`**, **`CHANGELOG.md`**.

### Changed

- `humanize-writing/SKILL.md` now references the per-language rewriting playbooks (they were
  added in v0.1 but never loaded), documents the brand profile, and includes the deterministic
  scan/verify commands with `${CLAUDE_PLUGIN_ROOT}` guidance.
- `humanize-design/SKILL.md` and `humanize-image/SKILL.md` document the brand profile and the
  mechanical scanners; `humanize-image` references the fix-brief template.
- Entry files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.cursorrules`,
  `.github/copilot-instructions.md`) now point at the router skill and the scripts, and list
  all supported language packs.
- `CONTRIBUTING.md` reflects the real repo layout (scripts, tests, desktop sync, brand profile,
  scanner rules); stale "no playbook yet" text removed.

### Notes

- `verify-donot.mjs` deliberately no longer treats Title-Case hyphenated words (`AI-powered`,
  `State-of-the-art`, `Long-term`) or bare all-caps acronyms as protected "model codes" — those
  are AI-slop phrases the repair step removes. Digit-bearing codes (`ISO 13485`, `GPT-4o`,
  `v1.2.0`) remain protected. Acronyms and capitalized proper nouns report as warnings.
- Custom `donot.patterns` run before numeric extraction so `제3조` is not also counted as `3조`.

## [0.1.0] — 2026-06-02

- Initial release: `humanize-writing` (EN + zh/es/ar/pt/ko packs + 5 language playbooks),
  `humanize-design`, `humanize-image`; Claude Code plugin; Codex / Gemini CLI / Copilot / Cursor
  entry files; Claude Desktop pack; ethics doc; taxonomies for writing / design / image.
