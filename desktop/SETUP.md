# Installing Human Craft in Claude Desktop

Claude Desktop (Pro/Team) Projects keep custom instructions + uploaded files across chats.
All desktop files are prefixed per skill (`writing-`, `design-`, `image-`) so one project can
hold every skill without filename collisions.

## Writing skill setup

**Step 1:** Projects → New Project → name it "Human Craft — Writing"

**Step 2:** Project settings → Custom instructions → paste the contents of
`desktop/project-instructions.md`

**Step 3:** Add files → upload from `desktop/writing/`:
- `writing-SKILL.md` (required)
- `writing-taxonomy.md` (required — English tells)
- `writing-playbook.md` (required — English fix recipes)
- `writing-taxonomy-ko.md` + `writing-playbook-ko.md` (optional — Korean)
- `writing-taxonomy-zh.md` + `writing-playbook-zh.md` (optional — Chinese Simplified)
- `writing-taxonomy-ja.md` + `writing-playbook-ja.md` (optional — Japanese)
- `writing-taxonomy-es.md` + `writing-playbook-es.md` (optional — Spanish)
- `writing-taxonomy-ar.md` + `writing-playbook-ar.md` (optional — Arabic)
- `writing-taxonomy-pt.md` + `writing-playbook-pt.md` (optional — Portuguese)

**Step 4:** Type `humanize` and paste your text.

---

## Design skill setup

**Step 1:** New Project → "Human Craft — Design"

**Step 2:** Custom instructions → paste `desktop/project-instructions.md`

**Step 3:** Upload all files from `desktop/design/`:
- `design-SKILL.md`, `design-taxonomy.md`, `design-playbook.md`

**Step 4:** Type `humanize` and paste your HTML/CSS/React (or describe a screenshot).

---

## Image skill setup

**Step 1:** New Project → "Human Craft — Image"

**Step 2:** Custom instructions → paste `desktop/project-instructions.md`

**Step 3:** Upload all files from `desktop/image/`:
- `image-SKILL.md`, `image-taxonomy.md`, `image-fix-brief-template.md`

**Step 4:** Attach the image and type `humanize this image` (or "does this look AI?").

---

## Combined project (writing + design + image)

Upload **all three sets** into one project — file names are prefixed
(`writing-*`, `design-*`, `image-*`), so nothing overwrites. The custom instructions route by
what you paste or attach. You can also upload your own `brand-profile.yml`/`brand-profile.json`
into the project and the skills will read it first.

---

## Updating

Desktop files are generated from `skills/` by `node scripts/sync-desktop.mjs` (CI checks they are
in sync). When the repo updates, pull the new files or watch
[Releases](https://github.com/sovit79/human-craft/releases) and re-upload.
