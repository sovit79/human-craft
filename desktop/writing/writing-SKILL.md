---
name: humanize-writing
description: >-
  Detect and remove "AI tells" from prose so it reads as deliberate human craft, not the default
  output of a chat model. Use whenever the user pastes AI-generated or AI-assisted text and asks to
  "de-slop", "remove AI tells", "make it sound human / human-written", "kill the ChatGPT voice",
  "humanize this draft", or "fix the AI writing". Supports English, 中文, 日本語, Español, العربية,
  Português, 한국어; language-agnostic engine for all others. Preserves meaning, facts, quotes,
  and genre. NOT a detector-bypass tool — see docs/ethics.md.
---

# humanize-writing

Remove the machine fingerprint from text while keeping its meaning 100% intact.

## When this triggers
Any of: "remove AI tells", "de-slop this", "make it read like a human wrote it", "kill the ChatGPT
voice", "remove translationese", "humanize this draft". One plain sentence is enough.

Works in any language; language-specific AI-tell patterns load automatically for Chinese (中文),
Japanese (日本語), Spanish (Español), Arabic (العربية), Portuguese (Português), and Korean (한국어).

## Brand profile (optional, read first)
If `brand-profile.yml` or `brand-profile.json` exists in the project root — or the user names
one — read it before detecting. Its `writing.voice`, `writing.banned_patterns`,
`writing.preferred_terms`, `writing.few_shot_samples`, `donot` terms/patterns, and the
`guardrails.change_rate` values override this skill's defaults. `--preset <channel>` (for example
`technical_doc`, `linkedin`, `cold_email`) narrows severity/change-rate for that channel.

## The 4 principles (non-negotiable)
1. **Intent invariant** — facts, numbers, proper nouns, dates, units, direct quotes, and
   `donot.terms` preserved exactly.
2. **Evidence-based** — edit only flagged spans (see taxonomy). Leave clean spans alone.
3. **Genre stays** — don't turn a report into an essay or a memo into a blog post.
4. **No over-editing** — warn above 30% change-rate, hard-stop above 50%, and ask the user
   (unless the brand profile sets stricter numbers).

## Loop
1. **Detect.** Auto-detect the input language. Load taxonomy files in this order:
   - Always load: `writing-taxonomy.md` (universal structural tells W-D through W-M,
     plus English vocabulary/phrase tells W-A through W-C).
   - Load the language pack if the input is in a supported language (taxonomy **and** playbook):

     | Language | Taxonomy | Playbook |
     |---|---|---|
     | Chinese (Simplified) 中文 | `writing-taxonomy-zh.md` | `writing-playbook-zh.md` |
     | Japanese 日本語 | `writing-taxonomy-ja.md` | `writing-playbook-ja.md` |
     | Spanish Español | `writing-taxonomy-es.md` | `writing-playbook-es.md` |
     | Arabic العربية | `writing-taxonomy-ar.md` | `writing-playbook-ar.md` |
     | Portuguese Português | `writing-taxonomy-pt.md` | `writing-playbook-pt.md` |
     | Korean 한국어 | `writing-taxonomy-ko.md` | `writing-playbook-ko.md` |

   - Other languages: apply universal tells (W-A through W-M) only. Note in output that no
     language pack is available yet — contributions welcome via `CONTRIBUTING.md`.

   Produce a span-level JSON report (id · severity · span · text · fix_direction) plus metrics
   (sentence-length CV, triple count, sentence-initial connectives, decorative emoji count).
2. **Repair.** Per finding, apply the smallest edit that removes the tell. Follow the English
   `writing-playbook.md` plus the language playbook loaded above. Track change-rate.
3. **Verify (parallel).**
   - *Fidelity:* did every fact / number / proper noun / quote survive? Focus on what the script
     cannot see (meaning, legal nuance, register). If not → roll back that edit.
   - *Naturalness:* re-run detection. Residual S1s? Over-editing signals (lost voice, altered
     meaning, register drift)?
4. **Grade & decide.** A → ship. B → ship with notes. C → second pass (max 3). D → recommend human
   review and show what's still flagged.

## Do-NOT touch
Numbers · units · dates · proper nouns · names · product/model names · text inside direct quotes ·
legal/regulatory wording · necessary technical terms · `donot.terms` from the brand profile.

## Output
- the cleaned text,
- a short diff of the most important changes (before → after),
- a grade (A/B/C/D) + any residual tells,
- detailed artifacts under `_workspace/{run-date-N}/`.

## Reference files
- `writing-taxonomy.md` — the 13 categories (W-A … W-M) with severities.
- `writing-playbook.md` — concrete English fix recipes per category.
- `writing-taxonomy-<code>.md` / `writing-playbook-<code>.md` — language packs (`zh`, `ja`, `es`, `ar`, `pt`, `ko`).
