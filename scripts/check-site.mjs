#!/usr/bin/env node
// Checks the static gallery before it is published: local files and paths, page addresses, each door's links,
// the agent guide, and the prototypes folder. Needs only Node.js 18 or later.
// Usage: node scripts/check-site.mjs [--online]   (--online also checks that every outside link answers)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = 'https://microsoft.github.io/customer-innovation/';
const repo = 'https://github.com/microsoft/customer-innovation';
const online = process.argv.includes('--online');
const problems = [];
const notes = [];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const decode = (value) => value.replaceAll('&amp;', '&');

const html = read('index.html');
const css = read('assets/gallery.css');
const llms = read('llms.txt');

// Local references must be relative and must exist, or they break under /customer-innovation/.
const local = [];
for (const [, attr, value] of html.matchAll(/\s(href|src)="([^"]*)"/g)) local.push({ from: `index.html ${attr}`, value: decode(value) });
for (const [, value] of css.matchAll(/url\(([^)]+)\)/g)) local.push({ from: 'assets/gallery.css url()', value: value.replace(/^['"]|['"]$/g, ''), base: 'assets' });
for (const [, value] of read('assets/gallery.js').matchAll(/import\('([^']+)'\)/g)) local.push({ from: 'assets/gallery.js import', value, base: 'assets' });
for (const ref of local) {
  const { value } = ref;
  if (/^(https?:|mailto:|data:|#)/.test(value)) continue;
  if (value.startsWith('/')) {
    problems.push(`${ref.from} uses the root-absolute path ${value}; use a relative path`);
    continue;
  }
  const file = path.join(root, ref.base ?? '', value.split(/[?#]/)[0]);
  if (!fs.existsSync(file)) problems.push(`${ref.from} points at ${value}, which does not exist`);
}

// Page addresses that leave the site (search results, social cards) must use the published address.
for (const [, value] of html.matchAll(/<(?:link rel="canonical" href|meta (?:property|name)="(?:og:url|og:image|twitter:image)" content)="([^"]*)"/g)) {
  if (!value.startsWith(site)) problems.push(`page address ${value} should start with ${site}`);
  else if (!fs.existsSync(path.join(root, value.slice(site.length) || 'index.html'))) problems.push(`page address ${value} has no file in the repository`);
}

// Every in-page link lands on an element with that id.
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!html.includes(`id="${id}"`)) problems.push(`index.html links to #${id}, which no element has`);
}

// Links that open a new tab must not hand the gallery to the opened page.
for (const [tag] of html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) {
  if (!/rel="[^"]*noopener/.test(tag)) problems.push(`a new-tab link lacks rel="noopener": ${tag.slice(0, 120)}`);
}

// Every door has a picture with alt text, a title, and a feedback page, and agents can find the same links in llms.txt.
const doors = [...html.matchAll(/<article data-slot="card"[\s\S]*?<\/article>/g)].map(([door]) => door);
if (doors.length === 0) problems.push('index.html has no doors (<article data-slot="card">)');
for (const door of doors) {
  const title = /data-slot="card-title"[^>]*>(?:<a [^>]*>)?([^<]+)/.exec(door)?.[1]?.trim() ?? '(no title)';
  if (!/<img [^>]*alt="[^"]+"/.test(door)) problems.push(`door "${title}" has a picture without alt text`);
  if (!llms.includes(title)) problems.push(`door "${title}" is not named in llms.txt`);
  const links = [...door.matchAll(/href="([^"#][^"]*)"/g)].map(([, href]) => decode(href));
  if (!links.some((href) => /\/issues\/?$/.test(href))) problems.push(`door "${title}" has no feedback link (a GitHub issues page)`);
  for (const href of links) {
    const absolute = /^https?:/.test(href) ? href : new URL(href, site).href;
    if (!llms.includes(absolute)) problems.push(`door "${title}" links to ${absolute}, which llms.txt does not list`);
  }
}

// The agent guide follows the llms.txt shape: a title, a summary, then sections of links.
if (!/^# .+\n\n> .+/.test(llms)) problems.push('llms.txt should open with "# Title" and a "> summary" line');
for (const [, url] of llms.matchAll(/\]\((https?:[^)]+)\)/g)) {
  if (url.startsWith(site) && !fs.existsSync(path.join(root, url.slice(site.length).split('#')[0] || 'index.html'))) problems.push(`llms.txt links to ${url}, which has no file`);
}

// Each small prototype has its own folder with a README.md and AGENTS.md, and the gallery links to it.
const prototypesDir = path.join(root, 'prototypes');
const prototypes = fs.existsSync(prototypesDir)
  ? fs.readdirSync(prototypesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  : [];
for (const name of prototypes) {
  for (const file of ['README.md', 'AGENTS.md']) {
    if (!fs.existsSync(path.join(prototypesDir, name, file))) problems.push(`prototypes/${name} has no ${file}`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) problems.push(`prototypes/${name} should be lowercase words joined by hyphens`);
  if (!html.includes(`prototypes/${name}/`)) problems.push(`prototypes/${name} has no door in index.html`);
}

// Template placeholders must not reach the public page or docs.
for (const file of ['index.html', 'llms.txt', 'README.md', 'SUPPORT.md']) {
  const text = read(file);
  for (const marker of ['TODO', 'REPO MAINTAINER', 'REPO OWNER', 'This repo has been populated by an initial template']) {
    if (text.includes(marker)) problems.push(`${file} still contains the placeholder "${marker}"`);
  }
}

if (online) {
  const urls = new Set();
  for (const text of [html, llms, read('README.md')]) {
    for (const [url] of text.matchAll(/https:\/\/[^\s"'<>)]+/g)) urls.add(decode(url).replace(/[.,]$/, ''));
  }
  for (const url of [...urls].sort()) {
    if (url.startsWith(site)) continue;
    let status;
    try {
      status = (await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'customer-innovation-link-check' } })).status;
    } catch (error) {
      status = error.cause?.code ?? error.message;
    }
    if (status === 200) continue;
    if (status === 404 && url.startsWith(repo)) notes.push(`${url} answers 404 until this repository is public`);
    else problems.push(`${url} answered ${status}`);
  }
}

for (const note of notes) console.log(`note: ${note}`);
if (problems.length) {
  for (const problem of problems) console.error(`problem: ${problem}`);
  console.error(`\n${problems.length} problem(s) found.`);
  process.exit(1);
}
console.log(`ok: ${doors.length} door(s), ${prototypes.length} small prototype(s), ${local.length} local reference(s) checked${online ? ', outside links checked' : ''}.`);
