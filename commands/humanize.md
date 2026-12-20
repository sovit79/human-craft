---
description: Remove AI tells from pasted text, UI code, or an attached image
argument-hint: [paste text / HTML / attach image]
---

Use the Human Craft `humanize` skill to handle this request. Detect what was given (text,
HTML/CSS/React, or an image) and follow the matching skill's loop: detect → repair → verify →
grade.

If a brand-profile.yml or brand-profile.json exists in the project root, load it first.

Input:

$ARGUMENTS
