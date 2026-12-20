# Image audit — example fix brief (fictional photo)

> Illustrative only: the "photo" is imaginary; there is no real image file, so provenance was
> **not inspected**. On a real file, run `exiftool -G1 -a` and `c2patool` and report what they find.

## Findings

```json
{
  "findings": [
    {
      "id": "I-A", "severity": "S1", "region": "subject's right hand (x 720-860, y 540-690)",
      "note": "six fingers; thumb joint bends backward",
      "fix_brief": "inpaint region; mask wrist + 40px forearm; prompt: realistic right hand, five fingers, natural proportions, matching skin tone and window light"
    },
    {
      "id": "I-B", "severity": "S1", "region": "background shop sign",
      "note": "garbled glyphs, reads like 'CAFÉF II'",
      "fix_brief": "inpaint with the intended string 'CAFE' or add the text as a real layer in post"
    },
    {
      "id": "I-C", "severity": "S1", "region": "forehead and cheeks",
      "note": "waxy skin, no pores, uniform glossy sheen",
      "fix_brief": "reduce global smoothing, add fine grain; add visible pores to forehead/nose"
    },
    {
      "id": "I-D", "severity": "S1", "region": "left window vs. cast shadows",
      "note": "window light comes from camera-left but the chair shadow falls left too",
      "fix_brief": "flip the chair shadow to fall right; keep one light direction (camera-left, soft)"
    },
    {
      "id": "I-E", "severity": "S2", "region": "glass reflections",
      "note": "reflections show a street that does not match the street in the window",
      "fix_brief": "inpaint the reflection to match the street/skyline, or lower its opacity to 20%"
    },
    {
      "id": "I-F", "severity": "S2", "region": "full frame",
      "note": "dead-center subject, strong teal-orange grade, heavy artificial bokeh",
      "fix_brief": "crop subject off-center; reduce saturation of the blue/orange split; dial bokeh back to f/2.8-like softness"
    }
  ],
  "verdict": "reads_as_generated",
  "top_fixes": ["right hand inpaint", "shop sign text", "skin texture"],
  "provenance": { "inspected": false, "tools": [], "observed": ["not inspected — fictional example"] }
}
```

## Fix these first

1. **Right hand** — inpaint with a generous mask (wrist + 40px of forearm) so the model has context.
2. **Shop sign** — the cleanest option is to composite the real word in post; otherwise inpaint.
3. **Skin texture** — global post step: fine grain + reduced smoothing; keeps the whole face
   consistent instead of patching one cheek.

## Re-prompt kit (if regenerating instead)

"Documentary photo, one person at a cafe table by a window, soft window light from camera-left at
5200K, 35mm lens, subject off-center right, visible skin pores and fabric weave, film grain, natural
color. No extra fingers, no garbled signage, no waxy skin, no impossible reflections."

## Provenance note

The image skill **reports** provenance (C2PA / Content Credentials / EXIF) and never strips or
falsifies it. Where disclosure is required, keep the credentials and disclose. See `docs/ethics.md`.
