# Image fix brief — output template

Use this shape for the `humanize-image` output. Keep the machine-readable block first so
another tool (or an inpainting model) can consume it, then the human summary.

## 1) Provenance inspection (report only — never strip or falsify)

Run what is available on the local file and record the raw result:

```bash
exiftool -G1 -a "image.png"          # EXIF/XMP/IPTC, Software, parameters, C2PA/JUMBF presence
c2patool "image.png"                 # C2PA manifest: issuer, claim generator, actions, signer
```

If neither tool is installed, state "provenance not inspected" instead of guessing. Quote the
fields a viewer or platform could read (e.g. `Software: DALL·E`, `C2PA: claim_generator =
Adobe Firefly`). Do not remove, rewrite or re-save over the original.

## 2) Findings block

```json
{
  "findings": [
    {
      "id": "I-A",
      "severity": "S1",
      "region": "subject's right hand (x 720-860, y 540-690)",
      "note": "six fingers; thumb joint bends backward",
      "fix_brief": "inpaint region; mask wrist + 40px forearm; prompt: realistic right hand, five fingers, natural proportions, matching skin tone and window light"
    }
  ],
  "verdict": "reads_as_generated",
  "top_fixes": ["right hand inpaint", "shop-sign text", "reduce forehead sheen"],
  "provenance": {
    "inspected": true,
    "tools": ["exiftool"],
    "observed": ["Software: Midjourney", "no C2PA manifest found"]
  }
}
```

- `id` — taxonomy ID (I-A … I-G).
- `severity` — S1 / S2 / S3 as defined in `image-tell-taxonomy.md`.
- `region` — pixel box or clear location ("upper-left window", "book spine").
- `fix_brief` — one concrete, executable repair: inpaint prompt, re-prompt cue, or post step.

## 3) Human summary

1. Verdict + one-line reason.
2. "Fix these first" — top 3 only, each with the repair route (inpaint / re-prompt / post).
3. Residual acceptable traits (e.g. "the shallow depth of field is fine — it reads like f/2
   portrait work, not a tell").
4. Provenance note: what exists, and the reminder to disclose when required (`docs/ethics.md`).

## Re-prompt kit (for regeneration)

When the user wants a re-prompt instead of inpainting, give one paragraph with:

- light direction + quality + color temperature ("soft window light camera-left, 5200K"),
- lens/framing cue ("35mm, off-center subject, horizon slightly low"),
- texture cue ("visible skin pores, film grain, real fabric weave"),
- explicit negative constraints ("no extra fingers, no garbled signage, no waxy sheen, no
  impossible geometry") — take them from the brand profile's `image.negative_constraints` if set.
