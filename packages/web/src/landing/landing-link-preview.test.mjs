import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// The landing page's link preview (LinkedIn, Slack, X and others read these tags, not the page body). The copy is the owner's
// (11 Dec 2026). By default this reads the source page and public/; with LANDING_BUILD=<a build's output directory, for example
// packages/web/dist-dev> it reads that build's landing page and the picture as that build serves it (the release smoke does this).
const web = fileURLToPath(new URL('../../', import.meta.url));
const build = process.env.LANDING_BUILD ? path.resolve(process.env.LANDING_BUILD) : null;
const html = readFileSync(build ? path.join(build, 'design/rabbit-hole-hero.html') : path.join(web, 'design/rabbit-hole-hero.html'), 'utf8');
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));

const TITLE = 'Rabbit Hole: an adaptive learning canvas';
const DESCRIPTION = 'Bring your sources, explanations, notes and practice together on one learning canvas. Ask questions, explore ideas and learn at your own pace.';
// The Rabbit Hole mark on black, 256 x 256: the PNG the app's own chat button uses (public/static, the path the workers serve for it).
// public/icon-1024.png is a cloud icon, not the mark.
const IMAGE = 'https://digrabbithole.com/static/rabbit-hole-white-on-black-256.png';

const tags = {};
for (const m of head.matchAll(/<meta\s+(name|property)="([^"]+)"\s+content="([^"]*)"\s*>/g)) (tags[m[2]] ||= []).push(m[3]);
const one = (key) => { assert.equal(tags[key]?.length, 1, `${key}: exactly one tag`); return tags[key][0]; };

test('the landing page head carries the link-preview tags with the approved copy, and the tab title is unchanged', () => {
  assert.match(head, /<title>Rabbit Hole<\/title>/);
  assert.equal(one('description'), DESCRIPTION);
  assert.equal(one('og:title'), TITLE);
  assert.equal(one('og:description'), DESCRIPTION);
  assert.equal(one('og:type'), 'website');
  assert.equal(one('og:url'), 'https://digrabbithole.com/');
  assert.equal(one('og:site_name'), 'Rabbit Hole');
  assert.equal(one('og:image'), IMAGE);
  assert.ok(one('og:image:alt').length > 0, 'og:image:alt is not empty');
  assert.equal(one('twitter:card'), 'summary');
  assert.equal(one('twitter:title'), TITLE);
  assert.equal(one('twitter:description'), DESCRIPTION);
  assert.equal(one('twitter:image'), IMAGE);
});

test('og:image is an absolute https PNG that the site serves, and its declared size is the file size', () => {
  const file = path.join(build || path.join(web, 'public'), new URL(IMAGE).pathname);
  const png = readFileSync(file);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'a PNG signature');
  assert.equal(png.readUInt32BE(16), Number(one('og:image:width')));
  assert.equal(png.readUInt32BE(20), Number(one('og:image:height')));
});
