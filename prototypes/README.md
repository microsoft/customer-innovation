# Prototypes

Every prototype in this repository has its own folder here. Each folder is self-contained, so people and their agents can find it, try it, and build on it on its own. [CONTRIBUTING.md](../CONTRIBUTING.md) has the steps to add one and the rules for what may go in it.

## What a folder holds

```text
prototypes/
  <folder-name>/
    README.md        what it does, who it helps, how to try it, and how to give feedback
    AGENTS.md        how a coding agent should read, run, and adapt it
    prototype.json   the title, summary, badge, and picture description the gallery shows
    cover.webp       its gallery picture, 1536 by 864 (or cover.png or cover.jpg)
    index.html       optional: a page people open at /customer-innovation/prototypes/<folder-name>/
    ...              the rest of its files, all inside this folder
```

- Name the folder in lowercase words joined by hyphens, after what the prototype does.
- Start from [`templates/prototype/`](../templates/prototype/), and replace every `TODO`.
- Use relative paths for every file it loads. Pictures, scripts, and styles must stay inside the folder; links may point back to the gallery.
- Use only publicly documented APIs and synthetic data.
- `node scripts/gallery.mjs` adds the folder's door to the gallery and its line to `llms.txt`. With an `index.html`, the door opens that page; without one, it opens the folder on GitHub, which shows its README, because GitHub Pages has no folder listings.
- Feedback goes in [this repository's issues](https://github.com/microsoft/customer-innovation/issues), with the folder name in brackets at the start of the title.

There are no prototypes in this folder yet.
