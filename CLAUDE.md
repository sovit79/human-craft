# CLAUDE.md — project instructions for Claude Code

This repo is **Human Craft**, a kit of skills that remove "AI tells" from writing, UI design, and
images so the output reads as deliberate human craft. When Claude Code runs inside this folder:

## Universal trigger

`humanize` alone (or "AI 티 없애줘" / "슬롭 제거" / "de-slop") → use the router skill
`.claude/skills/humanize/SKILL.md`, or inspect what was attached or pasted:
- **Image attached** → `.claude/skills/humanize-image/SKILL.md`
- **HTML / CSS / React / JSX code pasted** → `.claude/skills/humanize-design/SKILL.md`
- **Text / prose** → `.claude/skills/humanize-writing/SKILL.md`

> Installed as a plugin? Claude Code does not load a plugin-root CLAUDE.md. The plugin ships the
> same router skill (`skills/humanize/SKILL.md`) and `/human-craft:humanize` command instead.

## Load the right skill by intent
- Text pasted + "de-slop / remove AI tells / humanize / kill the ChatGPT voice" → `humanize-writing`.
- HTML/CSS/React, screenshot, or URL + "looks AI-generated / de-slop the UI / kill the AI look"
  → `humanize-design`.
- An image attached + "does this look AI / audit for tells / fix brief" → `humanize-image`.

## Brand profile
If `brand-profile.yml` or `brand-profile.json` exists in the project root, read it before
detecting — guardrails, Do-NOT terms, banned patterns, tokens and presets override the defaults.

## Always obey the 4 principles
1. Intent invariant (facts, numbers, proper nouns, quotes, functional behavior preserved 100%).
2. Evidence-based, surgical edits (only flagged spans/elements).
3. Genre/brand stays (remove the default, not the identity).
4. No over-editing (warn >30% change, hard-stop >50%, ask the user).

## Always run the full loop
detect → repair → verify (fidelity + naturalness, in parallel) → grade (A/B/C/D) → decide
(accept / 2nd pass up to 3 / rollback / hold for human review).

## Deterministic gates (when Node is available)
- Pre-scan: `node scripts/scan-tells.mjs --input <file> --lang <code>` (writing),
  `node scripts/slop-scan.mjs --input <page.html>` (design).
- After repair: `node scripts/verify-donot.mjs --orig <orig> --repaired <repaired> --json` —
  exit 1 means a protected token is missing or the change-rate ceiling was exceeded; roll back
  or re-fix before accepting.

## Ethics gate
This is a quality tool, not a detector-bypass tool. Never strip or falsify image provenance
(C2PA/EXIF). If the user's context implies required disclosure (academic, legal, journalism),
remind them to disclose. See docs/ethics.md.

## Workspace
Write detailed artifacts to `_workspace/{run-date-N}/` so runs never mix. Keep the chat reply concise:
cleaned output + key diffs + grade + residual tells.

## Reference files are the source of truth
Read the relevant `references/*taxonomy*.md` before detecting, and the matching `*playbook*.md`
before repairing. Don't rely on memory for the pattern lists — they're versioned in those files.
