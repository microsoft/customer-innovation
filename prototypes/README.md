# Small prototypes

A small prototype is one you can understand in a single sitting: a static page, a short script, or a focused example. Each one lives in its own folder here, so it's easy to find, try, and improve on its own. A project that needs its own build, releases, or issue tracker gets its own repository instead, and the gallery links to it.

## Folder convention

```text
prototypes/
  <short-name>/
    README.md      what it is, who it's for, how to try it, and how to give feedback
    AGENTS.md      how a coding agent should read, run, and adapt it
    index.html     optional: a page people can open at /customer-innovation/prototypes/<short-name>/
    ...            the rest of its files
```

- Name the folder in lowercase words joined by hyphens, after what the prototype does.
- Open `README.md` with one sentence on the problem it solves, then the fastest way to try it.
- Use only publicly documented APIs and synthetic data. Never commit customer data, credentials, or tenant identifiers.
- Use relative paths for every link and file, so the prototype works under `/customer-innovation/` on GitHub Pages and in a local preview.
- Ask for feedback in [this repository's issues](https://github.com/microsoft/customer-innovation/issues), with the folder name in the issue title.

## Add one

1. Create `prototypes/<short-name>/` with at least `README.md` and `AGENTS.md`.
2. Add a door for it in the gallery and a line in `llms.txt`, as [the main README](../README.md#link-a-standalone-project) describes. GitHub Pages has no folder listings, so point the door's "try it" link at `prototypes/<short-name>/` only when the folder has an `index.html`. Otherwise point it at the folder on GitHub, `https://github.com/microsoft/customer-innovation/tree/main/prototypes/<short-name>`, which shows its README. Point its code link at that folder on GitHub and its feedback link at this repository's issues.
3. Run `node scripts/check-site.mjs` from the repository root.

There are no small prototypes yet; the first one sets the example.
