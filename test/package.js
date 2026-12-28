// Checks the files that go to npm, so a new version of the build tools can't
// change them unnoticed. Needs a fresh `npm run build:css`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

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

test('princss has no runtime dependencies', async () => {
  assert.equal(JSON.parse(await read('package.json')).dependencies, undefined);
});

test('README and demo link the major version of package.json', async () => {
  const major = JSON.parse(await read('package.json')).version.split('.')[0];
  for (const file of ['README.md', 'index.html']) {
    const text = await read(file);
    const linked = Array.from(text.matchAll(/@seemann\/princss@([\w.]+)|latest (\d+)\.x/g), (match) => match[1] ?? match[2]);
    assert.ok(linked.length > 0, file);
    assert.deepEqual(linked.filter((version) => version !== major), [], file);
  }
});
