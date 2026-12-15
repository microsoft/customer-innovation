#!/usr/bin/env node
// Checks the static gallery before it is published: local files and paths, page addresses, each door's links,
// the agent guide, links into this repository, and the prototypes folder. Needs only Node.js 18 or later.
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
const exists = (file) => fs.existsSync(file);
const isDir = (file) => exists(file) && fs.statSync(file).isDirectory();
const decode = (value) => value.replaceAll('&amp;', '&');
const rel = (file) => path.relative(root, file).split(path.sep).join('/');

const html = read('index.html');
const llms = read('llms.txt');
const docs = ['index.html', 'llms.txt', 'README.md', 'SUPPORT.md', 'prototypes/README.md'].filter((file) => exists(path.join(root, file)));

// A local reference resolves against the file it sits in. It must be relative, stay in the repository, and exist.
// GitHub Pages has no folder listings, so a link to a folder works only when the folder has an index.html.
let localCount = 0;
function checkLocal(fromFile, value) {
  if (/^(https?:|mailto:|data:|#)/.test(value) || value === '') return;
  localCount += 1;
  if (value.startsWith('/')) return problems.push(`${fromFile} uses the root-absolute path ${value}; use a path relative to ${fromFile}`);
  const target = path.resolve(path.dirname(path.join(root, fromFile)), decodeURIComponent(value.split(/[?#]/)[0]));
  if (target !== root && !target.startsWith(root + path.sep)) return problems.push(`${fromFile} points at ${value}, outside the repository`);
  if (!exists(target)) return problems.push(`${fromFile} points at ${value}, which does not exist`);
  if (isDir(target) && !exists(path.join(target, 'index.html'))) problems.push(`${fromFile} points at the folder ${value}, which has no index.html, so GitHub Pages would show nothing there`);
}
function checkPage(file) {
  const text = read(file);
  for (const [, value] of text.matchAll(/\s(?:href|src)="([^"]*)"/g)) checkLocal(file, decode(value));
}
function checkStyles(file) {
  for (const [, value] of read(file).matchAll(/url\(([^)]+)\)/g)) checkLocal(file, value.replace(/^['"]|['"]$/g, ''));
}
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
}

checkPage('index.html');
checkStyles('assets/gallery.css');
for (const [, value] of read('assets/gallery.js').matchAll(/import\('([^']+)'\)/g)) checkLocal('assets/gallery.js', value);
const prototypesDir = path.join(root, 'prototypes');
const prototypeFiles = exists(prototypesDir) ? walk(prototypesDir).map(rel) : [];
for (const file of prototypeFiles) {
  if (file.endsWith('.html')) checkPage(file);
  if (file.endsWith('.css')) checkStyles(file);
}

// Page addresses that leave the site (search results, social cards) must use the published address.
for (const [, value] of html.matchAll(/<(?:link rel="canonical" href|meta (?:property|name)="(?:og:url|og:image|twitter:image)" content)="([^"]*)"/g)) {
  if (!value.startsWith(site)) problems.push(`page address ${value} should start with ${site}`);
  else if (!exists(path.join(root, value.slice(site.length) || 'index.html'))) problems.push(`page address ${value} has no file in the repository`);
}

// Every in-page link lands on an element with that id.
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!html.includes(`id="${id}"`)) problems.push(`index.html links to #${id}, which no element has`);
}

// Links that open a new tab must not hand the gallery to the opened page, and must say they open a new tab.
for (const [link, tag] of html.matchAll(/(<a [^>]*target="_blank"[^>]*>)[\s\S]*?<\/a>/g)) {
  if (!/rel="[^"]*noopener/.test(tag)) problems.push(`a new-tab link lacks rel="noopener": ${tag.slice(0, 120)}`);
  if (!/class="sr-only">\s*\(opens in a new tab\)</.test(link)) problems.push(`a new-tab link does not tell screen readers it opens a new tab: ${tag.match(/href="[^"]*"/)?.[0]}`);
}

// Links into this repository must match a file or folder on main, checked offline against this checkout.
const slug = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const headingsOf = (file) => [...read(file).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) => slug(heading));
function checkRepoLink(fromFile, url) {
  if (url !== repo && !url.startsWith(`${repo}/`)) return;
  const rest = url.slice(repo.length).replace(/\/$/, '');
  if (rest === '' || rest === '/issues') return;
  const match = /^\/(blob|tree)\/main\/([^?#]+)(?:#(.+))?$/.exec(rest);
  if (!match) return problems.push(`${fromFile} links to ${url}; link to the repository, its issues, or a blob or tree path on main`);
  const [, kind, file, anchor] = match;
  const target = path.join(root, decodeURIComponent(file));
  if (!exists(target)) return problems.push(`${fromFile} links to ${url}, but ${file} does not exist`);
  if (kind === 'blob' && isDir(target)) problems.push(`${fromFile} links to the folder ${file} with /blob/; use /tree/`);
  if (kind === 'tree' && !isDir(target)) problems.push(`${fromFile} links to the file ${file} with /tree/; use /blob/`);
  if (anchor && kind === 'blob' && file.endsWith('.md') && !headingsOf(file).includes(anchor)) problems.push(`${fromFile} links to ${url}, but ${file} has no heading #${anchor}`);
}
const urlsIn = (text) => [...text.matchAll(/https:\/\/[^\s"'<>()\]`]+/g)].map(([url]) => decode(url).replace(/[.,;:]$/, ''));
for (const file of docs) for (const url of new Set(urlsIn(read(file)))) checkRepoLink(file, url);
for (const file of docs.filter((doc) => doc.endsWith('.md'))) {
  for (const [, value] of read(file).matchAll(/\]\((?!https?:|mailto:|#)([^)\s]+)\)/g)) {
    const [target, anchor] = value.split('#');
    const resolved = rel(path.resolve(path.dirname(path.join(root, file)), decodeURIComponent(target)));
    if (!exists(path.join(root, resolved))) problems.push(`${file} links to ${value}, which does not exist`);
    else if (anchor && resolved.endsWith('.md') && !headingsOf(resolved).includes(anchor)) problems.push(`${file} links to ${value}, but ${resolved} has no heading #${anchor}`);
  }
}

// Every door has a picture with alt text, a title, and a feedback page, and llms.txt lists each of its links exactly.
const llmsUrls = new Set(urlsIn(llms));
const doors = [...html.matchAll(/<article data-slot="card"[\s\S]*?<\/article>/g)].map(([door]) => door);
const doorLinks = new Set();
if (doors.length === 0) problems.push('index.html has no doors (<article data-slot="card">)');
for (const door of doors) {
  const title = /data-slot="card-title"[^>]*>(?:<a [^>]*>)?([^<]+)/.exec(door)?.[1]?.trim() ?? '(no title)';
  if (!/<img [^>]*alt="[^"]+"/.test(door)) problems.push(`door "${title}" has a picture without alt text`);
  if (!llms.includes(title)) problems.push(`door "${title}" is not named in llms.txt`);
  const links = [...door.matchAll(/href="([^"#][^"]*)"/g)].map(([, href]) => decode(href));
  if (!links.some((href) => /\/issues\/?$/.test(href))) problems.push(`door "${title}" has no feedback link (a GitHub issues page)`);
  for (const href of links) {
    doorLinks.add(href);
    const absolute = /^https?:/.test(href) ? href : new URL(href, site).href;
    if (!llmsUrls.has(absolute)) problems.push(`door "${title}" links to ${absolute}, which llms.txt does not list`);
  }
}

// The agent guide follows the llms.txt shape: a title, a summary, then sections of links.
if (!/^# .+\n\n> .+/.test(llms)) problems.push('llms.txt should open with "# Title" and a "> summary" line');
for (const url of llmsUrls) {
  if (url.startsWith(site)) checkLocal('llms.txt', url.slice(site.length).split('#')[0] || 'index.html');
}

// Each small prototype has its own folder with a README.md and AGENTS.md and a door that opens it: its page when it
// has an index.html, or its folder on GitHub, which shows its README, when it doesn't.
const prototypes = exists(prototypesDir) ? fs.readdirSync(prototypesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
for (const name of prototypes) {
  for (const file of ['README.md', 'AGENTS.md']) {
    if (!exists(path.join(prototypesDir, name, file))) problems.push(`prototypes/${name} has no ${file}`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) problems.push(`prototypes/${name} should be lowercase words joined by hyphens`);
  const page = `prototypes/${name}/`;
  const code = `${repo}/tree/main/prototypes/${name}`;
  if (exists(path.join(prototypesDir, name, 'index.html'))) {
    if (!doorLinks.has(page)) problems.push(`prototypes/${name} has an index.html, so its door should link to ${page}`);
  } else if (!doorLinks.has(code) && !doorLinks.has(`${repo}/blob/main/prototypes/${name}/README.md`)) {
    problems.push(`prototypes/${name} has no index.html, so its door should link to its folder on GitHub, ${code}`);
  }
}

// Template placeholders must not reach the public page or docs.
for (const file of ['index.html', 'llms.txt', 'README.md', 'SUPPORT.md']) {
  const text = read(file);
  for (const marker of ['TODO', 'REPO MAINTAINER', 'REPO OWNER', 'This repo has been populated by an initial template']) {
    if (text.includes(marker)) problems.push(`${file} still contains the placeholder "${marker}"`);
  }
}

if (online) {
  const status = async (url) => {
    try {
      return (await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'customer-innovation-link-check' } })).status;
    } catch (error) {
      return error.cause?.code ?? error.message;
    }
  };
  // Before this repository is public, GitHub answers 404 for it; its links were checked against the files above instead.
  const repoHidden = (await status(repo)) === 404;
  if (repoHidden) notes.push(`${repo} is not public yet, so links into it were checked against this checkout only`);
  const urls = new Set(docs.flatMap((file) => urlsIn(read(file))));
  for (const url of [...urls].sort()) {
    if (url.startsWith(site)) continue;
    if (repoHidden && (url === repo || url.startsWith(`${repo}/`))) continue;
    const answer = await status(url);
    if (answer !== 200) problems.push(`${url} answered ${answer}`);
  }
}

for (const note of notes) console.log(`note: ${note}`);
if (problems.length) {
  for (const problem of problems) console.error(`problem: ${problem}`);
  console.error(`\n${problems.length} problem(s) found.`);
  process.exit(1);
}
console.log(`ok: ${doors.length} door(s), ${prototypes.length} small prototype(s), ${localCount} local reference(s) checked${online ? ', outside links checked' : ''}.`);
