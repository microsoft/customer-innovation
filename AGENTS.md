# Instructions for coding agents

Follow [CONTRIBUTING.md](CONTRIBUTING.md); it is the authoritative guide for this repository, for people and agents alike. This file adds only what agents need on top of it.

## Where work goes

- Put each new prototype in its own folder under `prototypes/<folder-name>/`, started from `templates/prototype/`. Keep every file it needs inside that folder.
- Work IQ lives in another repository. Never move, copy, or edit it, or any other repository, from here; the gallery only links to it.
- Leave the doors between the `prototypes:start` and `prototypes:end` markers in `index.html` and `llms.txt` to `node scripts/gallery.mjs`.
- Add no package, build step, or tool to the repository root. A prototype that needs a dependency declares it inside its own folder.

## Before you hand work back

Run these from the repository root and fix everything they report:

```sh
node scripts/gallery.mjs
node scripts/check-site.mjs
node --test scripts/check-site.test.mjs
```

`node scripts/check-site.mjs --online` also checks outside links. Before this repository is public, links into it are checked against your checkout.

## Never

- Add customer names or data, credentials, internal links or context, or personal data, even in examples, tests, commit messages, or pull request text. Use made-up data, and `example.com` addresses for email.
- Add third-party files without recording their license in [NOTICE.md](NOTICE.md).
- Change repository settings, access, workflows, branch rules, or GitHub Pages.
- Say or imply that anything here is approved, endorsed, supported, or released.
