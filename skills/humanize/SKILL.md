---
name: humanize
description: >-
  Route any "AI tell" removal request to the right Human Craft skill. Use when the user says
  "humanize", "de-slop", "remove AI tells", "AI 티 없애줘", "슬롭 제거", "kill the AI look",
  or pastes text, HTML/CSS/React, or attaches an image and wants it to read as deliberate
  human craft. Detects the input type and loads humanize-writing, humanize-design, or
  humanize-image.
---

# humanize — router

One trigger word loads this skill; this skill picks the right worker and hands off.

## Route by what the user gave you

| Input | Load this skill | Read these first |
|---|---|---|
| Text / prose / email / doc / post | `humanize-writing` | its `SKILL.md`, then `references/ai-tell-taxonomy.md` (+ language pack) |
| HTML / CSS / JSX / a screenshot or URL of a UI | `humanize-design` | its `SKILL.md`, then `references/design-slop-taxonomy.md` |
| An attached or referenced image | `humanize-image` | its `SKILL.md`, then `references/image-tell-taxonomy.md` |

If the input is mixed (e.g. a landing page with copy), run the matching skills in order:
design first (structure), then writing (copy), then image (if an image is attached).

Skills ship together in one plugin; in folder mode they sit at `skills/<name>/SKILL.md`
(synced to `.claude/skills/<name>/SKILL.md`).

## Before running

- If a `brand-profile.yml` or `brand-profile.json` exists in the project root (or the user
  names one), read it first — its guardrails, Do-NOT terms, banned patterns, tokens and
  presets override the defaults. Otherwise use the skill defaults.
- Apply the 4 principles from the chosen skill: intent invariant, evidence-based, genre/brand
  stays, no over-editing.
- This is a craft/quality kit, not a detector-bypass tool. Never strip or falsify image
  provenance. See `docs/ethics.md`.

## After running

Report: the repaired output, key before→after diffs, the grade (A/B/C/D), residual tells,
and the path of any artifacts written under `_workspace/{run-date-N}/`.
