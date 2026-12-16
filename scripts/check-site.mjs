#!/usr/bin/env node
// Copyright (c) Microsoft Corporation.
// Licensed under the MIT license.
// Checks the static gallery before it is published: local files and paths, page addresses, each door's links,
// the agent guide, links into this repository, each prototype folder, and common privacy mistakes. Needs only
// Node.js 18 or later.
// Usage: node scripts/check-site.mjs [--online]   (--online also checks that every outside link answers)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, ignoredFolders, readPrototypes, repo, site } from './gallery.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const online = process.argv.includes('--online');
const problems = [];
const notes = [];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(file);
const isDir = (file) => exists(file) && fs.statSync(file).isDirectory();
// Undo the page's HTML escaping exactly once, so "&amp;lt;" reads back as "&lt;" and never as "<".
const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const decode = (value) => value.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => entities[entity]);
const rel = (file) => path.relative(root, file).split(path.sep).join('/');

const html = read('index.html');
const llms = read('llms.txt');
// Install and cache folders, such as node_modules, are never part of a prototype's source, so they are skipped.
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [path.join(dir, entry.name)];
    return ignoredFolders.has(entry.name) ? [] : walk(path.join(dir, entry.name));
  });
}
const prototypesDir = path.join(root, 'prototypes');
const prototypeFiles = exists(prototypesDir) ? walk(prototypesDir).map(rel) : [];
const templateFiles = exists(path.join(root, 'templates')) ? walk(path.join(root, 'templates')).map(rel) : [];
const docs = ['index.html', 'llms.txt', 'README.md', 'SUPPORT.md', 'CONTRIBUTING.md', 'AGENTS.md', ...[...prototypeFiles, ...templateFiles].filter((file) => file.endsWith('.md'))].filter((file) => exists(path.join(root, file)));

// A local reference resolves against the file it sits in. It must be relative, stay in the repository, and exist.
// GitHub Pages has no folder listings, so a link to a folder works only when the folder has an index.html.
// Inside a prototype, every file a page loads must also stay inside the prototype's folder; only links may leave it.
let localCount = 0;
const inside = (target, folder) => target === folder || target.startsWith(folder + path.sep);
function checkLocal(fromFile, value, within = null) {
  if (/^(https?:|mailto:|data:|#)/.test(value) || value === '') return;
  localCount += 1;
  if (value.startsWith('/')) return problems.push(`${fromFile} uses the root-absolute path ${value}; use a path relative to ${fromFile}`);
  const target = path.resolve(path.dirname(path.join(root, fromFile)), decodeURIComponent(value.split(/[?#]/)[0]));
  if (!inside(target, root)) return problems.push(`${fromFile} points at ${value}, outside the repository`);
  if (within && !inside(target, path.join(root, within))) return problems.push(`${fromFile} loads ${value} from outside ${within}/; keep every file a prototype needs inside its folder`);
  if (!exists(target)) return problems.push(`${fromFile} points at ${value}, which does not exist`);
  if (isDir(target) && !exists(path.join(target, 'index.html'))) problems.push(`${fromFile} points at the folder ${value}, which has no index.html, so GitHub Pages would show nothing there`);
}
function checkPage(file, within = null) {
  for (const [, tag, attributes] of read(file).matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    for (const [, value] of attributes.matchAll(/\s(?:href|src)="([^"]*)"/g)) checkLocal(file, decode(value), tag.toLowerCase() === 'a' ? null : within);
  }
}
function checkStyles(file, within = null) {
  for (const [, value] of read(file).matchAll(/url\(([^)]+)\)/g)) checkLocal(file, value.replace(/^['"]|['"]$/g, ''), within);
}
const folderOf = (file) => file.split('/').slice(0, 2).join('/');

checkPage('index.html');
checkStyles('assets/gallery.css');
for (const [, value] of read('assets/gallery.js').matchAll(/import\('([^']+)'\)/g)) checkLocal('assets/gallery.js', value);
for (const file of prototypeFiles) {
  const within = file.split('/').length > 2 ? folderOf(file) : null;
  if (file.endsWith('.html')) checkPage(file, within);
  if (file.endsWith('.css')) checkStyles(file, within);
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
const llmsLabels = [...llms.matchAll(/\[((?:\\.|[^\]\\\n])*)\]\(/g)].map(([, label]) => label.replace(/\\(.)/g, '$1'));
const doors = [...html.matchAll(/<article data-slot="card"[\s\S]*?<\/article>/g)].map(([door]) => door);
const doorLinks = new Set();
if (doors.length === 0) problems.push('index.html has no doors (<article data-slot="card">)');
for (const door of doors) {
  const title = decode(/data-slot="card-title"[^>]*>(?:<a [^>]*>)?([^<]+)/.exec(door)?.[1]?.trim() ?? '(no title)');
  if (!/<img [^>]*alt="[^"]+"/.test(door)) problems.push(`door "${title}" has a picture without alt text`);
  if (!llmsLabels.some((label) => label.includes(title))) problems.push(`door "${title}" is not named in llms.txt`);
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

// Each prototype has its own folder with a README.md, an AGENTS.md, a prototype.json the gallery reads, and a cover
// picture, and a door that opens it: its page when it has an index.html, or its folder on GitHub, which shows its
// README, when it doesn't.
const prototypes = readPrototypes(root);
for (const prototype of prototypes) {
  const { slug, manifest } = prototype;
  const folder = `prototypes/${slug}`;
  for (const file of ['README.md', 'AGENTS.md']) {
    if (!exists(path.join(root, folder, file))) problems.push(`${folder} has no ${file}`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) problems.push(`${folder} should be lowercase words joined by hyphens`);
  problems.push(...prototype.problems);
  if (manifest) {
    const heading = exists(path.join(root, folder, 'README.md')) ? /^# (.+)$/m.exec(read(`${folder}/README.md`))?.[1]?.trim() : null;
    if (heading && typeof manifest.title === 'string' && heading !== manifest.title.trim()) problems.push(`${folder}/README.md is titled "${heading}" but prototype.json says "${manifest.title}"; use the same title`);
  }
  if (!prototype.cover) problems.push(`${folder} has no cover picture (cover.webp, cover.png, or cover.jpg)`);
  const page = `${folder}/`;
  const code = `${repo}/tree/main/${folder}`;
  if (prototype.hasPage) {
    if (!doorLinks.has(page)) problems.push(`${folder} has an index.html, so its door should link to ${page}`);
  } else if (!doorLinks.has(code)) {
    problems.push(`${folder} has no index.html, so its door should link to its folder on GitHub, ${code}`);
  }
}
for (const file of templateFiles.length ? ['README.md', 'AGENTS.md', 'prototype.json'] : []) {
  if (!exists(path.join(root, 'templates/prototype', file))) problems.push(`templates/prototype has no ${file}`);
}

// The doors and agent-guide lines for prototypes are written by scripts/gallery.mjs, so they must match prototypes/.
try {
  for (const [file, { current, generated }] of Object.entries(build(root))) {
    if (current !== generated) problems.push(`${file} is out of date with prototypes/; run node scripts/gallery.mjs`);
  }
} catch (error) {
  // Invalid prototype.json files are already reported above, from the same validation the gallery uses.
  if (!error.problems) problems.push(error.message);
}

// Common privacy mistakes in prototypes and their starter files. Passing this is not proof that a change is safe to
// make public; a person still reads every change.
const textFile = /\.(md|html?|css|m?js|cjs|jsx?|tsx?|json|txt|csv|ya?ml|toml|xml|svg|py|ps1|sh|ipynb)$/i;
const secretFile = /(^|\/)(\.env(\..*)?|.*\.(pem|pfx|p12|key))$/i;
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\b(?:AccountKey|SharedAccessKey|SharedAccessSignature)=/i, 'a connection string key'],
  [/[?&]sig=[A-Za-z0-9%+/=]{20,}/, 'a signed URL'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'a cloud access key'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'a signed token'],
  [/\b(?:client[_-]?secret|api[_-]?key|password|secret)["']?\s*[:=]\s*["'][^"'\s<>${}]{8,}["']/i, 'a hard-coded secret'],
];
const madeUpDomains = /(^|\.)(example\.(com|org|net)|contoso\.com|fabrikam\.com)$/i;
for (const file of [...prototypeFiles, ...templateFiles]) {
  if (secretFile.test(file)) {
    problems.push(`${file} looks like a secrets file; keep secrets out of the repository`);
    continue;
  }
  if (!textFile.test(file)) continue;
  const text = read(file);
  for (const [pattern, what] of secrets) if (pattern.test(text)) problems.push(`${file} seems to contain ${what}; remove it`);
  for (const [, domain] of text.matchAll(/[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})/g)) {
    if (!madeUpDomains.test(domain)) problems.push(`${file} has an email address at ${domain}; use made-up addresses at example.com`);
  }
  if (file.startsWith('prototypes/') && file.split('/').length > 2 && /\bTODO\b/.test(text)) problems.push(`${file} still has a TODO from the starter files`);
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
console.log(`ok: ${doors.length} door(s), ${prototypes.length} prototype(s), ${localCount} local reference(s) checked${online ? ', outside links checked' : ''}.`);
