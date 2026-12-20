# Human Craft — AI-tell removal kit

Remove "AI tells" from writing, UI design, and images. Detect → repair → verify → grade.

## Universal trigger

`humanize` (or "de-slop", "AI 티 없애줘", "슬롭 제거") → check what was pasted or attached:
- **Image** → follow `image-SKILL.md`, then `image-taxonomy.md` and `image-fix-brief-template.md`
- **HTML / CSS / React / JSX code** → read `design-SKILL.md`, then `design-taxonomy.md` and `design-playbook.md`
- **Text / prose** → read `writing-SKILL.md`, then `writing-taxonomy.md` and `writing-playbook.md`

If language-specific taxonomy files are uploaded (`writing-taxonomy-ko.md`, `-zh`, `-ja`, `-es`,
`-ar`, `-pt`), load the matching pair (`writing-taxonomy-<code>.md` + `writing-playbook-<code>.md`)
for the input language in addition to `writing-taxonomy.md`.

If a brand profile file is uploaded (`brand-profile.yml` or `.json`), read it first — its
guardrails, Do-NOT terms, banned patterns, tokens, and presets override the defaults.

## 4 principles (always)

1. **Intent invariant** — facts, numbers, proper nouns, quotes, functional behavior: preserved 100%.
2. **Evidence-based** — edit only flagged spans/elements. Leave clean spans alone.
3. **Genre stays** — don't turn a report into an essay or a dashboard into a poster.
4. **No over-editing** — warn >30% change-rate, hard-stop >50%, ask the user.

## Loop

detect → repair → verify (fidelity + naturalness) → grade (A/B/C/D) → decide

## Ethics

Quality tool. Not for detector bypass or hiding AI use where disclosure is required.
See `docs/ethics.md`.
