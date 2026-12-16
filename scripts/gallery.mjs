#!/usr/bin/env node
// Copyright (c) Microsoft Corporation.
// Licensed under the MIT license.
// Writes the gallery's doors and agent-guide lines for the prototypes in prototypes/<slug>/, from each folder's
// prototype.json. Run it after adding or changing a prototype; with --check it only reports whether they are current.
// Usage: node scripts/gallery.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const repo = 'https://github.com/microsoft/customer-innovation';
export const site = 'https://microsoft.github.io/customer-innovation/';
export const coverNames = ['cover.webp', 'cover.png', 'cover.jpg'];
export const start = '<!-- prototypes:start (written by scripts/gallery.mjs from prototypes/*/prototype.json; do not edit by hand) -->';
export const end = '<!-- prototypes:end -->';
// Folders that package managers and tools create inside a prototype; Git ignores them and no check reads them.
export const ignoredFolders = new Set(['node_modules', '.venv', '__pycache__']);

// Classes copied from the hand-written doors in index.html, so a generated door looks like the others.
const css = {
  article: "relative isolate flex min-w-0 list-none flex-col overflow-hidden rounded-ouro-xl border bg-(--ouro-bg) border-(--ouro-bd) [--ouro-bg:var(--card)] [--ouro-scroller-surface:var(--card)] [--ouro-message-list-bubble-default:var(--muted)] [--ouro-bd:var(--border)] text-card-foreground shadow-(--shadow-xs) gap-6 py-6 press cursor-pointer outline-ring -outline-offset-2 has-[[data-card-link]:focus-visible]:outline-2 has-[[data-card-link]:focus-visible]:outline-solid motion-safe:has-[[data-card-link]:active]:scale-(--ouro-press-scale) group/card [:where(&amp;_:is(a,button,input,select,textarea,label,summary,[tabindex]:not([tabindex='-1']),[role=button],[data-linked]):not([data-stretched-link]))]:relative [:where(&amp;_:is(a,button,input,select,textarea,label,summary,[tabindex]:not([tabindex='-1']),[role=button],[data-linked]):not([data-stretched-link]))]:z-10 h-full",
  media: "relative overflow-hidden -mt-6 motion-safe:[&amp;_:is(img,video)]:transition-transform motion-safe:[&amp;_:is(img,video)]:duration-(--ouro-duration-base) motion-safe:[&amp;_:is(img,video)]:ease-(--ouro-ease-out) motion-safe:pointer-fine:group-hover/card:[&amp;_:is(img,video)]:scale-[1.03] motion-safe:group-has-[:focus-visible]/card:[&amp;_:is(img,video)]:scale-[1.03]",
  ratio: "relative w-full overflow-hidden *:absolute *:inset-0 *:size-full *:object-cover",
  header: "flex items-start gap-4 max-sm:flex-col max-sm:gap-3 px-6",
  text: "flex min-w-0 flex-1 flex-col gap-1",
  title: "[@layer_ouro-reset]:m-0 font-[family-name:var(--font-heading,inherit)] font-semibold text-foreground text-balance text-lg tracking-[calc(-0.01em*var(--ouro-heading-tracking,1))]",
  titleLink: "text-inherit no-underline outline-none after:absolute after:inset-0 after:z-1 after:content-[''] after:transition-colors after:duration-(--ouro-duration-fast) pointer-fine:hover:after:bg-foreground/[0.03] active:after:bg-foreground/[0.06]",
  description: "[@layer_ouro-reset]:m-0 text-sm text-muted-foreground text-pretty",
  action: "flex shrink-0 items-center gap-2",
  badge: "relative isolate box-border inline-flex shrink-0 items-center gap-1 align-middle h-ouro-6 rounded-ouro-md border border-solid px-2 text-xs/none font-medium whitespace-nowrap no-underline bg-(--ouro-bg) state-layer [--ouro-bd:transparent] [--ouro-bg:color-mix(in_oklab,var(--ouro-tone)_10%,transparent)] text-[color-mix(in_oklab,var(--ouro-tone)_80%,var(--foreground))] [:is([data-scroll-viewport],[data-ouro-message-list-scroller])_&amp;]:text-[color-mix(in_oklab,var(--ouro-tone)_70%,var(--foreground))] contrast-more:[--ouro-bd:currentColor] [--ouro-tone:var(--success)]",
  footer: "flex flex-wrap items-center gap-2 px-6",
  row: "flex flex-row [@layer_ouro-reset]:m-0 p-0 list-none min-w-0 border-0 gap-4 items-center justify-between flex-wrap mt-auto w-full pt-2",
  primary: "[@layer_ouro-reset]:m-0 text-sm text-primary text-pretty inline-flex items-center gap-1.5",
  primaryLabel: "font-semibold",
  arrowRight: "lucide lucide-arrow-right size-4 shrink-0",
  arrowUpRight: "lucide lucide-arrow-up-right size-4 shrink-0",
  links: "flex flex-row [@layer_ouro-reset]:m-0 p-0 list-none min-w-0 border-0 gap-4 items-center justify-start flex-wrap",
  link: "rounded-xs underline decoration-current/40 decoration-1 underline-offset-4 transition-[text-decoration-color] duration-(--ouro-duration-fast) ease-[ease] pointer-fine:hover:decoration-current active:opacity-70 outline-ring outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid [@layer_ouro-reset]:[&amp;&gt;svg:not([data-ouro-external])]:inline-block [@layer_ouro-reset]:[&amp;&gt;svg:not([data-ouro-external])]:align-[-0.125em] pointer-coarse:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:inline-flex pointer-coarse:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:min-h-ouro-11 pointer-coarse:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:min-w-ouro-11 pointer-coarse:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:items-center in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:focus-visible:outline-transparent in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:focus-visible:decoration-ring in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:focus-visible:decoration-2 [@layer_ouro-reset]:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:has-[&gt;svg:not([data-ouro-external])]:inline-flex [@layer_ouro-reset]:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:has-[&gt;svg:not([data-ouro-external])]:items-center [@layer_ouro-reset]:not-in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:has-[&gt;svg:not([data-ouro-external])]:gap-1.5 [@layer_ouro-reset]:in-[:is(p,label,dt,dd,[data-ouro=text],[data-ouro-text])]:[&amp;&gt;svg:not([data-ouro-external])]:mx-[0.25em] text-foreground data-current:font-semibold data-current:text-foreground data-current:decoration-primary data-current:decoration-2 data-current:underline-offset-5 data-current:[text-decoration-skip-ink:none] data-current:pointer-fine:hover:decoration-primary forced-colors:data-current:bg-[Highlight] forced-colors:data-current:text-[HighlightText]",
  linkText: "min-w-0",
  linkIcon: "whitespace-nowrap",
  external: "ms-0.5 inline size-[0.75em] align-baseline",
};

const escape = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Keep the last two words together, as the rest of the page does.
const keepLastWords = (text) => escape(text).replace(/ (\S+)$/, '&nbsp;$1');

// The fields prototype.json may have, and whether each is required. Every value is one line of text.
export const fields = { title: true, summary: true, imageAlt: true, badge: false };

// The problems with one prototype.json, as messages naming the file; none means the gallery can show it.
export function validateManifest(manifest, file) {
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return [`${file} should be a JSON object with "title", "summary", "imageAlt", and optionally "badge"`];
  }
  const problems = [];
  for (const [key, required] of Object.entries(fields)) {
    const value = manifest[key];
    if (value === undefined) {
      if (required) problems.push(`${file} needs a "${key}"`);
    } else if (typeof value !== 'string') {
      problems.push(`${file} "${key}" should be text`);
    } else if (!value.trim()) {
      problems.push(required ? `${file} needs a "${key}"; it is blank` : `${file} "${key}" is blank; give it text or leave it out`);
    } else if (/[\u0000-\u001f\u007f]/.test(value)) {
      problems.push(`${file} "${key}" should be one line of plain text, without line breaks or tabs`);
    }
  }
  for (const key of Object.keys(manifest)) {
    if (!(key in fields)) problems.push(`${file} has "${key}", which the gallery doesn't use; the fields are ${Object.keys(fields).join(', ')}`);
  }
  return problems;
}

export function readPrototypes(root) {
  const dir = path.join(root, 'prototypes');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !ignoredFolders.has(entry.name))
    .map((entry) => entry.name)
    .sort()
    .map((slug) => {
      const folder = path.join(dir, slug);
      const file = `prototypes/${slug}/prototype.json`;
      let manifest = null;
      let problems;
      try {
        manifest = JSON.parse(fs.readFileSync(path.join(folder, 'prototype.json'), 'utf8'));
        problems = validateManifest(manifest, file);
      } catch (error) {
        problems = [error.code === 'ENOENT' ? `prototypes/${slug} has no prototype.json` : `${file} is not valid JSON: ${error.message}`];
      }
      return { slug, manifest: problems.length ? null : manifest, problems, hasPage: fs.existsSync(path.join(folder, 'index.html')), cover: coverNames.find((name) => fs.existsSync(path.join(folder, name))) ?? null };
    });
}

// A prototype with an index.html opens as a page on the site. Without one it opens its folder on GitHub, which shows
// its README, because GitHub Pages has no folder listings.
export function linksFor(prototype) {
  const code = `${repo}/tree/main/prototypes/${prototype.slug}`;
  return {
    try: prototype.hasPage ? `prototypes/${prototype.slug}/` : code,
    code,
    agents: `${repo}/blob/main/prototypes/${prototype.slug}/AGENTS.md`,
    feedback: `${repo}/issues`,
  };
}

const newTab = ' target="_blank" rel="noopener noreferrer"';
const newTabNote = (slot) => `<span${slot ? ' data-slot="card-link-note"' : ''} class="sr-only"> (opens in a new tab)</span>`;
const arrowRight = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${css.arrowRight}" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>`;
const arrowUpRight = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${css.arrowUpRight}" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>`;
const external = `<svg aria-hidden="true" data-ouro-external="" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="${css.external}"><path d="M6 3h7v7M13 3 4 12"></path></svg>`;
const link = (href, text) => `<a data-ouro-control="link" data-ouro-part="root" data-ouro="link" class="${css.link}" href="${escape(href)}"${newTab}><span data-slot="link-text" class="${css.linkText}">${text}<span data-slot="link-icon" class="${css.linkIcon}"><span aria-hidden="true">\u2060</span>${external}</span></span>${newTabNote(false)}</a>`;

function door(prototype, indent) {
  const { title, summary, badge = 'Prototype', imageAlt } = prototype.manifest;
  const links = linksFor(prototype);
  const page = prototype.hasPage;
  const secondary = [page ? link(links.code, 'Code') : '', link(links.agents, 'AGENTS.md'), link(links.feedback, 'Feedback')].join('');
  const lines = [
    `<article data-slot="card" data-ouro="card" data-linked="" data-follows-link="" class="${css.article}">`,
    `  <div data-slot="card-media" class="${css.media}">`,
    `    <div data-ouro="aspect-ratio" class="${css.ratio}" style="aspect-ratio: 1.77778 / 1;"><img alt="${escape(imageAlt)}" width="1536" height="864" loading="lazy" src="prototypes/${prototype.slug}/${prototype.cover ?? coverNames[0]}"></div>`,
    '  </div>',
    `  <div data-slot="card-header" class="${css.header}">`,
    `    <div data-slot="card-text" class="${css.text}">`,
    `      <h3 data-slot="card-title" data-ouro="heading" class="${css.title}"><a data-card-link="" data-stretched-link="" data-ouro-control="card" data-ouro-part="link" class="${css.titleLink}" href="${escape(links.try)}"${page ? '' : newTab}>${escape(title)}${page ? '' : newTabNote(true)}</a></h3>`,
    `      <div data-slot="card-description" data-ouro="text" class="${css.description}">${keepLastWords(summary)}</div>`,
    '    </div>',
    `    <div data-slot="card-action" class="${css.action}"><span data-slot="badge" data-ouro="badge" class="${css.badge}">${escape(badge)}</span></div>`,
    '  </div>',
    `  <div data-slot="card-footer" class="${css.footer}">`,
    `    <div data-ouro="row" class="${css.row}"><span data-ouro="text" class="${css.primary}"><span class="${css.primaryLabel}">${page ? 'Open prototype' : 'Read guide'}</span>${page ? arrowRight : arrowUpRight}</span><div data-ouro="row" class="${css.links}">${secondary}</div></div>`,
    '  </div>',
    '</article>',
  ];
  return lines.map((line) => indent + line).join('\n');
}

// Backslashes and square brackets would end or break a Markdown link label, so they are escaped there.
export const markdownLabel = (text) => text.replace(/[\\[\]]/g, '\\$&');

function agentLine(prototype) {
  const { title, summary } = prototype.manifest;
  const links = linksFor(prototype);
  const open = prototype.hasPage ? site + links.try : links.try;
  const extra = prototype.hasPage ? `[code](${links.code}), [AGENTS.md](${links.agents})` : `[AGENTS.md](${links.agents})`;
  return `- [${markdownLabel(title)}](${open}): ${summary} (${extra})`;
}

function replaceBlock(text, file, body) {
  const at = text.indexOf(start);
  const stop = text.indexOf(end);
  if (at < 0 || stop < at) throw new Error(`${file} is missing the ${start.slice(0, 26)} and ${end} markers`);
  const indent = text.slice(text.lastIndexOf('\n', at) + 1, at);
  return text.slice(0, at) + start + (body ? `\n${body}` : '') + `\n${indent}` + text.slice(stop);
}

// Returns the current and the generated text of each file the gallery writes. Any invalid prototype.json stops the
// build, so a mistake can never drop a door or write a half-filled one.
export function build(root) {
  const prototypes = readPrototypes(root);
  const invalid = prototypes.flatMap((prototype) => prototype.problems);
  if (invalid.length) throw Object.assign(new Error(invalid.join('\n')), { problems: invalid });
  const files = {};
  for (const [file, render] of [
    ['index.html', (indent) => prototypes.map((prototype) => door(prototype, indent)).join('\n')],
    ['llms.txt', () => prototypes.map(agentLine).join('\n')],
  ]) {
    const current = fs.readFileSync(path.join(root, file), 'utf8');
    const at = current.indexOf(start);
    const indent = at < 0 ? '' : current.slice(current.lastIndexOf('\n', at) + 1, at);
    files[file] = { current, generated: replaceBlock(current, file, render(indent)) };
  }
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  let files;
  try {
    files = build(root);
  } catch (error) {
    for (const problem of error.problems ?? [error.message]) console.error(`problem: ${problem}`);
    console.error('\nNothing was written. Fix the problems above, then run node scripts/gallery.mjs again.');
    process.exit(1);
  }
  const stale = Object.keys(files).filter((file) => files[file].current !== files[file].generated);
  if (process.argv.includes('--check')) {
    if (stale.length) {
      console.error(`problem: ${stale.join(' and ')} ${stale.length > 1 ? 'are' : 'is'} out of date with prototypes/; run node scripts/gallery.mjs`);
      process.exit(1);
    }
    console.log('ok: the gallery matches prototypes/.');
  } else {
    for (const file of stale) fs.writeFileSync(path.join(root, file), files[file].generated);
    console.log(stale.length ? `updated ${stale.join(' and ')}` : 'the gallery already matches prototypes/');
  }
}
