# Examples (measured, reproducible)

All numbers below are real outputs of the scripts in this repo on the files in this folder
(`examples/`), run with Node 22. Re-run the commands to verify.

## Writing — Korean (`writing-ko-before.md` → `writing-ko-after.md`)

| Metric | Before | After |
|---|---|---|
| `scan-tells.mjs` S1 | 4 | 0 |
| `scan-tells.mjs` S2 | 6 | 1 (rhythm heuristic, `W-H`) |
| `verify-donot.mjs` | — | PASS · change rate 47.4% (warn band 30–50%) |

`3개월` and `42%` survive unchanged; no new numbers were introduced.

```bash
node scripts/scan-tells.mjs --input examples/writing-ko-before.md
node scripts/scan-tells.mjs --input examples/writing-ko-after.md
node scripts/verify-donot.mjs --orig examples/writing-ko-before.md --repaired examples/writing-ko-after.md
```

## Writing — English (`writing-en-before.md` → `writing-en-after.md`)

| Metric | Before | After |
|---|---|---|
| `scan-tells.mjs` S1 | 3 | 0 |
| `scan-tells.mjs` S2 | 14 | 0 |
| `verify-donot.mjs` | — | PASS · change rate 47.8% (warn band) |

`1,200` and `14` survive unchanged.

## Design (`design-before.html` → `design-after.html`)

| Metric | Before | After |
|---|---|---|
| `slop-scan.mjs` slop_score | 22 (heavy) | 0 (clean) |
| S1 / S2 findings | 10 / 12 | 0 / 0 |

`design-before.html` is the default AI look (purple→blue gradient hero, Inter, glass cards,
colored left-border quote, emoji icons, bento grid, rounded-xl everywhere, drifting blurred
blobs, placeholder-only input). `design-after.html` is the same fictional product rebuilt with
one editorial direction: serif display headlines, a 2+1 feature layout, flat ink colors, 1px
rules, real labels, visible focus states, and honest copy (no invented metrics).

The screenshots of both pages are in `docs/images/design-before.png` and
`docs/images/design-after.png`.

## Image (`image-audit-example.md`)

A filled `humanize-image` output for a fictional photo: six findings (I-A … I-F), a top-3 fix
list, a re-prompt kit, and an explicit "provenance not inspected" note. Use it as the output
shape (see `skills/humanize-image/references/fix-brief-template.md`).
