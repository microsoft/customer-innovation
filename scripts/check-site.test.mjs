// Copyright (c) Microsoft Corporation.
// Licensed under the MIT license.
// Tests for adding a prototype: each case copies this repository into .check-work/ (ignored by Git), adds a
// throwaway prototype from the real starter files, and runs the real gallery and check scripts on that copy, so no
// test prototype ever reaches the gallery. Run with: node --test scripts/check-site.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(root, '.check-work');
const repo = 'https://github.com/microsoft/customer-innovation';
after(() => fs.rmSync(work, { recursive: true, force: true }));

function copyRepo(name) {
  const dir = path.join(work, name);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const entry of fs.readdirSync(root)) {
    if (!['.git', '.check-work', 'node_modules'].includes(entry)) fs.cpSync(path.join(root, entry), path.join(dir, entry), { recursive: true });
  }
  return dir;
}
function run(dir, script, args = []) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [path.join(dir, 'scripts', script), ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (error) {
    return { code: error.status, out: `${error.stdout}${error.stderr}` };
  }
}

// A real PNG of the given size in one flat colour, made here so the tests need no picture files of their own.
function png(width, height) {
  const crc = (bytes) => {
    let c = ~0;
    for (const byte of bytes) {
      c ^= byte;
      for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc((width * 3 + 1) * height, 0x5a);
  for (let y = 0; y < height; y += 1) rows[y * (width * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

// Follow CONTRIBUTING.md: copy the starter files, replace every TODO, add a cover, and optionally a page.
function addPrototype(dir, slug, { title = 'Fixture notes', page = false } = {}) {
  const folder = path.join(dir, 'prototypes', slug);
  fs.cpSync(path.join(dir, 'templates', 'prototype'), folder, { recursive: true });
  for (const file of ['README.md', 'AGENTS.md']) {
    const text = fs.readFileSync(path.join(folder, file), 'utf8');
    fs.writeFileSync(path.join(folder, file), text.replace(/^# TODO: [^\n]*/, `# ${title}`).replaceAll('[TODO-folder-name]', `[${slug}]`).replace(/TODO: [^\n]*/g, 'Made-up text for a test, with a made-up contact, pat@example.com.'));
  }
  fs.writeFileSync(path.join(folder, 'prototype.json'), `${JSON.stringify({ title, summary: 'A throwaway prototype that only exists while the tests run.', badge: 'Test', imageAlt: 'A flat grey test picture' }, null, 2)}\n`);
  fs.writeFileSync(path.join(folder, 'cover.png'), png(16, 9));
  if (page) fs.writeFileSync(path.join(folder, 'index.html'), '<!doctype html>\n<html lang="en"><title>Fixture page</title><link rel="stylesheet" href="page.css"><img src="cover.png" alt="A flat grey test picture"><a href="../../">Back to the gallery</a></html>\n');
  if (page) fs.writeFileSync(path.join(folder, 'page.css'), 'body { margin: 0; }\n');
  return folder;
}
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');

test('the repository passes its checks and its gallery lists no test prototypes', () => {
  const result = run(root, 'check-site.mjs');
  assert.equal(result.code, 0, result.out);
  for (const file of ['index.html', 'llms.txt']) assert.doesNotMatch(read(root, file), /fixture-/);
  assert.equal(run(root, 'gallery.mjs', ['--check']).code, 0);
});

test('a prototype without a page joins the gallery and opens its folder on GitHub', () => {
  const dir = copyRepo('notes');
  addPrototype(dir, 'fixture-notes');
  const stale = run(dir, 'gallery.mjs', ['--check']);
  assert.equal(stale.code, 1);
  assert.match(stale.out, /out of date with prototypes\/; run node scripts\/gallery\.mjs/);
  assert.equal(run(dir, 'gallery.mjs').code, 0);
  const check = run(dir, 'check-site.mjs');
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /3 door\(s\), 1 prototype\(s\)/);
  const html = read(dir, 'index.html');
  assert.match(html, new RegExp(`href="${repo}/tree/main/prototypes/fixture-notes" target="_blank" rel="noopener noreferrer">Fixture notes<span data-slot="card-link-note" class="sr-only"> \\(opens in a new tab\\)</span></a>`));
  assert.match(html, /src="prototypes\/fixture-notes\/cover\.png"/);
  assert.ok(read(dir, 'llms.txt').includes(`- [Fixture notes](${repo}/tree/main/prototypes/fixture-notes): A throwaway prototype that only exists while the tests run. ([AGENTS.md](${repo}/blob/main/prototypes/fixture-notes/AGENTS.md))`));
  assert.match(run(dir, 'gallery.mjs').out, /already matches/);
});

test('a prototype with a page opens that page from the gallery', () => {
  const dir = copyRepo('page');
  addPrototype(dir, 'fixture-page', { title: 'Fixture page', page: true });
  run(dir, 'gallery.mjs');
  const check = run(dir, 'check-site.mjs');
  assert.equal(check.code, 0, check.out);
  assert.match(read(dir, 'index.html'), /href="prototypes\/fixture-page\/">Fixture page<\/a>/);
  assert.ok(read(dir, 'llms.txt').includes('- [Fixture page](https://microsoft.github.io/customer-innovation/prototypes/fixture-page/): '));
});

const broken = [
  ['a starter TODO is left in', (folder) => fs.appendFileSync(path.join(folder, 'README.md'), '\nTODO: finish this.\n'), /fixture-page\/README\.md still has a TODO/],
  ['AGENTS.md is missing', (folder) => fs.rmSync(path.join(folder, 'AGENTS.md')), /prototypes\/fixture-page has no AGENTS\.md/],
  ['the cover picture is missing', (folder) => fs.rmSync(path.join(folder, 'cover.png')), /has no cover picture/],
  ['the page loads a file from outside its folder', (folder) => fs.appendFileSync(path.join(folder, 'index.html'), '<img src="../../assets/cit-mark.png" alt="x">\n'), /loads \.\.\/\.\.\/assets\/cit-mark\.png from outside prototypes\/fixture-page\//],
  ['the page uses a root-absolute path', (folder) => fs.appendFileSync(path.join(folder, 'index.html'), '<img src="/customer-innovation/prototypes/fixture-page/cover.png" alt="x">\n'), /uses the root-absolute path/],
  ['a file has a hard-coded secret', (folder) => fs.writeFileSync(path.join(folder, 'settings.json'), '{ "client_secret": "abcd1234efgh5678" }\n'), /settings\.json seems to contain a hard-coded secret/],
  ['a file has an email address outside the made-up domains', (folder) => fs.appendFileSync(path.join(folder, 'README.md'), '\nWrite to someone@mail.invalid.\n'), /email address at mail\.invalid/],
  ['a secrets file is added', (folder) => fs.writeFileSync(path.join(folder, '.env'), 'NAME=value\n'), /\.env looks like a secrets file/],
  ['the README and prototype.json titles differ', (folder) => fs.writeFileSync(path.join(folder, 'README.md'), fs.readFileSync(path.join(folder, 'README.md'), 'utf8').replace('# Fixture page', '# Another title')), /use the same title/],
  ['prototype.json has a field the gallery ignores', (folder) => {
    const file = path.join(folder, 'prototype.json');
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), owner: 'someone' }));
  }, /"owner", which the gallery doesn't use/],
  ['the gallery was not updated after a change', (folder) => {
    const file = path.join(folder, 'prototype.json');
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), summary: 'A changed summary.' }));
  }, /index\.html is out of date with prototypes\//],
];
for (const [name, breakIt, expected] of broken) {
  test(`the check fails when ${name}`, () => {
    const dir = copyRepo(name.replace(/\W+/g, '-'));
    const folder = addPrototype(dir, 'fixture-page', { title: 'Fixture page', page: true });
    run(dir, 'gallery.mjs');
    assert.equal(run(dir, 'check-site.mjs').code, 0, 'the fixture should pass before it is broken');
    breakIt(folder);
    const check = run(dir, 'check-site.mjs');
    assert.equal(check.code, 1, check.out);
    assert.match(check.out, expected);
  });
}

test('titles with &, quotes, and brackets reach the page and the agent guide intact', () => {
  const dir = copyRepo('escaping');
  addPrototype(dir, 'fixture-mail', { title: 'Mail & Calendar' });
  addPrototype(dir, 'fixture-notes', { title: 'Notes [beta] "draft"', page: true });
  assert.equal(run(dir, 'gallery.mjs').code, 0);
  const check = run(dir, 'check-site.mjs');
  assert.equal(check.code, 0, check.out);
  const html = read(dir, 'index.html');
  const llms = read(dir, 'llms.txt');
  assert.match(html, />Mail &amp; Calendar<span data-slot="card-link-note"/);
  assert.match(html, />Notes \[beta\] &quot;draft&quot;<\/a>/);
  assert.ok(llms.includes(`- [Mail & Calendar](${repo}/tree/main/prototypes/fixture-mail): `));
  assert.ok(llms.includes('- [Notes \\[beta\\] "draft"](https://microsoft.github.io/customer-innovation/prototypes/fixture-notes/): '));
  assert.doesNotMatch(html + llms, /&amp;amp;|undefined/);
});

const invalidManifests = [
  ['has a JSON syntax error', '{ "title": "Fixture broken", }', /prototypes\/fixture-broken\/prototype\.json is not valid JSON/],
  ['is a list', '[1, 2]', /prototypes\/fixture-broken\/prototype\.json should be a JSON object/],
  ['is null', 'null', /prototypes\/fixture-broken\/prototype\.json should be a JSON object/],
  ['is a string', '"Fixture broken"', /prototypes\/fixture-broken\/prototype\.json should be a JSON object/],
  ['has no title', { summary: 'Made up.', imageAlt: 'Grey' }, /prototypes\/fixture-broken\/prototype\.json needs a "title"/],
  ['has a blank summary', { title: 'Fixture broken', summary: '   ', imageAlt: 'Grey' }, /needs a "summary"; it is blank/],
  ['has an empty badge', { title: 'Fixture broken', summary: 'Made up.', imageAlt: 'Grey', badge: '' }, /"badge" is blank; give it text or leave it out/],
  ['has a badge of spaces', { title: 'Fixture broken', summary: 'Made up.', imageAlt: 'Grey', badge: '  ' }, /"badge" is blank; give it text or leave it out/],
  ['has a picture description that is not text', { title: 'Fixture broken', summary: 'Made up.', imageAlt: 5 }, /"imageAlt" should be text/],
  ['has a line break in its summary', { title: 'Fixture broken', summary: 'One line.\nTwo lines.', imageAlt: 'Grey' }, /"summary" should be one line of plain text/],
  ['has a field the gallery ignores', { title: 'Fixture broken', summary: 'Made up.', imageAlt: 'Grey', owner: 'someone' }, /"owner", which the gallery doesn't use/],
];
for (const [name, manifest, expected] of invalidManifests) {
  test(`when a prototype.json ${name}, the gallery writes nothing and every check fails clearly`, () => {
    const dir = copyRepo(`invalid-${name.replace(/\W+/g, '-')}`);
    addPrototype(dir, 'fixture-page', { title: 'Fixture page', page: true });
    assert.equal(run(dir, 'gallery.mjs').code, 0);
    addPrototype(dir, 'fixture-broken', { title: 'Fixture broken' });
    fs.writeFileSync(path.join(dir, 'prototypes', 'fixture-broken', 'prototype.json'), typeof manifest === 'string' ? manifest : JSON.stringify(manifest));
    const before = { html: read(dir, 'index.html'), llms: read(dir, 'llms.txt') };
    for (const args of [[], ['--check']]) {
      const result = run(dir, 'gallery.mjs', args);
      assert.equal(result.code, 1, `gallery.mjs ${args.join(' ')}: ${result.out}`);
      assert.match(result.out, expected);
      assert.doesNotMatch(result.out, /out of date|TypeError|at file:/);
    }
    assert.match(run(dir, 'gallery.mjs').out, /Nothing was written/);
    assert.equal(read(dir, 'index.html'), before.html, 'index.html must not change');
    assert.equal(read(dir, 'llms.txt'), before.llms, 'llms.txt must not change');
    assert.match(before.html, />Fixture page<\/a>/);
    const check = run(dir, 'check-site.mjs');
    assert.equal(check.code, 1, check.out);
    assert.match(check.out, expected);
    assert.doesNotMatch(check.out, /undefined|TypeError/);
  });
}

test('install and cache folders are ignored by Git and by the checks, but secrets beside them are not', (t) => {
  const dir = copyRepo('install-folders');
  const folder = addPrototype(dir, 'fixture-page', { title: 'Fixture page', page: true });
  const noisy = 'TODO: a dependency note\nWrite to maintainer@mail.invalid.\n<img src="/root/absolute.png">\npassword = "abcdefgh12345678"\n';
  for (const file of ['node_modules/some-package/README.md', 'node_modules/some-package/index.html', '.venv/lib/site.py', '__pycache__/notes.md']) {
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    fs.writeFileSync(path.join(folder, file), noisy);
  }
  fs.mkdirSync(path.join(dir, 'prototypes', 'node_modules', 'some-package'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'prototypes', 'node_modules', 'some-package', 'README.md'), noisy);
  assert.equal(run(dir, 'gallery.mjs').code, 0);
  const clean = run(dir, 'check-site.mjs');
  assert.equal(clean.code, 0, clean.out);
  assert.match(clean.out, /3 door\(s\), 1 prototype\(s\)/);

  fs.writeFileSync(path.join(folder, '.env'), 'NAME=value\n');
  fs.mkdirSync(path.join(folder, 'src'));
  fs.writeFileSync(path.join(folder, 'src', 'config.js'), 'export const password = "abcdefgh12345678";\n');
  const flagged = run(dir, 'check-site.mjs');
  assert.equal(flagged.code, 1);
  assert.match(flagged.out, /fixture-page\/\.env looks like a secrets file/);
  assert.match(flagged.out, /fixture-page\/src\/config\.js seems to contain a hard-coded secret/);
  assert.doesNotMatch(flagged.out, /node_modules|\.venv|__pycache__/);

  if (!fs.existsSync(path.join(root, '.git'))) return t.skip('not a Git checkout');
  const paths = ['node_modules/a.js', '.venv/b.py', '__pycache__/c.pyc', '.env', 'src/config.js'].map((file) => `prototypes/fixture-page/${file}`);
  const ignored = execFileSync('git', ['check-ignore', ...paths], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(ignored, paths.slice(0, 3));
});
