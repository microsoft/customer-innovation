# Contributing

This repository holds the customer gallery and every prototype in it. Each prototype is one self-contained folder under `prototypes/<folder-name>/`, so people and their agents can find it, try it, and build on it without reading anything else. This guide is the authoritative set of steps and rules for people and coding agents; [AGENTS.md](AGENTS.md) adds only what agents need on top.

Work IQ is the one exception. It lives in [its own repository](https://github.com/customer-innovation/workiq-agent-poc), and the gallery only links to it. Don't move, copy, or change it from here.

## What belongs here

A prototype belongs here when someone can try it in a few minutes, it uses publicly documented APIs and synthetic data, and you would be glad for anyone to read every file in it.

Never add:

- customer names, customer data, or anything a customer shared with you;
- credentials, keys, tokens, connection strings, or tenant, subscription, or account identifiers;
- internal links, documents, discussions, or the names of internal systems, teams, or people;
- personal data, including real email addresses and screenshots that show them;
- third-party code, images, fonts, or data unless its license allows it and you record it in [NOTICE.md](NOTICE.md) with the license text;
- statements that a prototype is approved, endorsed, supported, or released.

## Add a prototype

1. Choose a folder name: lowercase words joined by hyphens, named for what the prototype does, such as `meeting-notes-digest`.
2. Copy the starter files, using your folder name in place of `meeting-notes-digest`:

    ```sh
    cp -R templates/prototype prototypes/meeting-notes-digest
    ```

3. Fill in `README.md`, `AGENTS.md`, and `prototype.json`, and replace every `TODO`. The gallery takes the title, one-sentence summary, badge, and picture description from `prototype.json`.
4. Add a cover picture made for this prototype as `cover.webp`, `cover.png`, or `cover.jpg`, at 1536 by 864 pixels.
5. Add the prototype's own files. Keep everything it needs inside its folder and refer to its files with relative paths, so it works on GitHub Pages under `/customer-innovation/` and in a local preview. If people open it in a browser, name the page `index.html`; the gallery then opens that page. Without one, the gallery opens the folder on GitHub, which shows its README. Commit files that run as they are; this repository has no build step.
6. Update the gallery and the agent guide, then check everything:

    ```sh
    node scripts/gallery.mjs
    node scripts/check-site.mjs
    ```

7. Preview it from the folder that contains your clone with `python3 -m http.server 8000`, then open <http://localhost:8000/customer-innovation/>.
8. Open a pull request. Say what the prototype does and who it helps, and add screenshots of it running with synthetic data.

## Review checklist

The author and the reviewer both check each pull request against this list. `scripts/check-site.mjs` catches common mistakes, such as keys, tokens, and real email addresses, but only a person can tell that a change is safe to make public.

- Every file uses synthetic data and publicly documented APIs.
- Nothing names a customer, an internal system, or a person, and no screenshot shows private content.
- Every third-party file has its license recorded in [NOTICE.md](NOTICE.md), and its license allows sharing here.
- The prototype runs from its folder as its README describes.
- `node scripts/check-site.mjs` passes.

## Change the gallery or the scripts

- The gallery page is `index.html`, styled by `assets/gallery.css`. `scripts/gallery.mjs` writes the doors for prototypes in this repository between the `prototypes:start` and `prototypes:end` markers, so don't edit between them by hand. The Work IQ doors above the markers are written by hand.
- If you change the look of a door, change the hand-written doors and the door in `scripts/gallery.mjs` together.
- After changing a script, run its tests with `node --test scripts/check-site.test.mjs`. The tests build throwaway prototypes in `.check-work/`, which Git ignores, so nothing from them reaches the gallery.

## Feedback and license

Feedback on the gallery and on prototypes in this repository goes in [this repository's issues](https://github.com/microsoft/customer-innovation/issues), with the prototype's folder name in brackets at the start of the title. Contributions are licensed under the [MIT License](LICENSE), and most need a Contributor License Agreement, as the [README](README.md#contributing) explains.
