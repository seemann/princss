// Checks the files that go to npm, so a new version of the build tools can't
// change them unnoticed. Needs a fresh `npm run build:css`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

for (const file of ['dist/princss.css', 'dist/princss.min.css']) {
  const css = await read(file);

  test(`${file} starts with the license banner`, () => {
    assert.match(css, /^\/\*! princss \| MIT License/);
  });

  test(`${file} has every rule in the layer princss`, () => {
    let depth = 0;
    let outside = '';
    for (const part of css.replace(/\/\*.*?\*\//gs, '').split(/([{}])/)) {
      if (part === '}') depth -= 1;
      if (depth === 0 && part !== '}') outside += part;
      if (part === '{') depth += 1;
    }
    assert.equal(outside.replace(/@layer princss\s*\{/g, '').trim(), '');
  });

  test(`${file} keeps modern CSS as it is`, () => {
    assert.match(css, /light-dark\(/);
    assert.match(css, /@media\s*\(width\s*>=\s*48rem\)/);
    assert.match(css, /margin-block/);
  });
}

test('princss.min.css stays below 5 KB with gzip', async () => {
  const size = gzipSync(await read('dist/princss.min.css')).length;
  assert.ok(size < 5000, `${size} bytes. Simplify first, only the maintainer raises the limit.`);
});

test('README lists exactly the custom properties of variables.css', async () => {
  const names = (text, pattern) => [...new Set(Array.from(text.matchAll(pattern), (match) => match[1]))].sort();
  const defined = names(await read('src/css/variables.css'), /^\s*(--[\w-]+):/gm);
  assert.ok(defined.length > 0);
  assert.deepEqual(names(await read('README.md'), /^\| *`(--[\w-]+)`/gm), defined);
});

test('princss has no runtime dependencies', async () => {
  assert.equal(JSON.parse(await read('package.json')).dependencies, undefined);
});

test('README, demo and banner link the major version of package.json', async () => {
  const major = JSON.parse(await read('package.json')).version.split('.')[0];
  for (const file of ['README.md', 'index.html', 'src/index.css']) {
    const text = await read(file);
    const linked = Array.from(text.matchAll(/@seemann\/princss@([\w.]+)|latest (\d+)\.x/g), (match) => match[1] ?? match[2]);
    assert.ok(linked.length > 0, file);
    assert.deepEqual(linked.filter((version) => version !== major), [], file);
  }
});

// Whoever only sees the CDN link or the minified file finds the README there.
test('CDN example and banner link the guide', async () => {
  for (const file of ['README.md', 'index.html', 'dist/princss.css', 'dist/princss.min.css']) {
    assert.match(await read(file), /princss.*guide: https:\/\/cdn\.jsdelivr\.net\/npm\/@seemann\/princss@\d+\/README\.md/i, file);
  }
});
