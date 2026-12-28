// Draws everything in public/: the pictures, the icons, the video, the favicon,
// the touch icon and the image for link previews. Run it by hand after a change
// in motifs.js, with Chrome and ffmpeg installed: node demo/drawings/draw.mjs
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const publicFile = (name) => fileURLToPath(new URL(`../../public/${name}`, import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();

const show = async (width, height, html) => {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>body { margin: 0 } svg { display: block; height: 100vh; width: 100vw }</style>${html}`);
};

await page.setContent('<svg id="s" xmlns="http://www.w3.org/2000/svg"></svg>');
const drawings = await page.evaluate(`${await readFile(new URL('./motifs.js', import.meta.url), 'utf8')};draw()`);
await writeFile(publicFile('icons.svg'), drawings['icons.svg']);

// Pictures: pixels, because the filters are slow and look different in every browser.
const pictures = {};
for (const [name, svg] of Object.entries(drawings).filter(([file]) => file !== 'icons.svg')) {
  await show(...(name === 'castle.svg' ? [880, 880] : [1280, 720]), svg);
  const png = (await page.screenshot({ omitBackground: true })).toString('base64');
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.82).split(',')[1];
  }, png);
  pictures[name] = webp;
  await writeFile(publicFile(name.replace('.svg', '.webp')), Buffer.from(webp, 'base64'));
}

// Video: the clock of Cinderella strikes midnight.
const frames = await mkdtemp(`${tmpdir()}/midnight-`);
const fps = 12;
await show(960, 540, `<style>body { background: #FCF1EF }</style>${drawings['cinderella.svg']}`);
for (let i = 0; i < fps * 7; i++) {
  const time = i / fps;
  const second = Math.min(5, Math.floor(time));
  const step = Math.min(1, (time - Math.floor(time)) * 4);
  const minute = time >= 6 ? 5 : Math.max(0, second - 1 + (second ? step : 0));
  await page.evaluate((angle) => document.getElementById('hand').setAttribute('transform', `rotate(${angle} 800 420)`), minute * 6);
  await page.screenshot({ path: `${frames}/${String(i).padStart(3, '0')}.png` });
}
const video = spawnSync('ffmpeg', ['-y', '-framerate', `${fps}`, '-i', `${frames}/%03d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-movflags', '+faststart', publicFile('midnight.mp4')]);
if (video.status !== 0) throw new Error(`ffmpeg: ${video.error ?? video.stderr}`);

// Favicon and touch icon: the crown of the header, cut closer to fill the tab.
const crown = drawings['icons.svg'].match(/<symbol id="crown"[^>]*>(.*?)<\/symbol>/s)[1];
// The colors of .demo-icon in demo.css.
const light = 'color: #2D2423; --icon-gold: #DDA23A; --icon-red: #B02A3F';
const dark = 'color: #EFE1E0; --icon-gold: #C98F33; --icon-red: #C2405A';
await show(180, 180, `<svg viewBox="-8 -9 64 64" style="background: #FDF1F0; ${light}">${crown}</svg>`);
await page.screenshot({ path: publicFile('apple-touch-icon.png') });
await writeFile(publicFile('favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 1 44 44">
  <!-- Drawn by demo/drawings/draw.mjs. The ink gets light on dark browser tabs. -->
  <style>svg { ${light} } @media (prefers-color-scheme: dark) { svg { ${dark} } }</style>
  ${crown}
</svg>
`);

// Link previews: the castle next to the name, on the paper of the page.
await show(1200, 630, `<style>
  body { align-items: center; background: #FDF1F0; box-sizing: border-box; color: #2D2423; display: flex; gap: 48px; height: 630px; padding: 0 72px }
  img { width: 500px }
  h1 { font: 400 132px/1 'Palatino Linotype', 'URW Palladio L', P052, serif; letter-spacing: -0.02em; margin: 0 0 20px }
  p { font: italic 36px/1.35 'Palatino Linotype', 'URW Palladio L', P052, serif; margin: 0 0 36px }
  code { background: #F1DFDC; border-radius: 8px; font: 25px 'Liberation Mono', monospace; padding: 14px 20px }
</style><img src="data:image/webp;base64,${pictures['castle.svg']}"><div><h1>princss</h1><p>A small and simple CSS starting point so you can feel like a princess.</p><code>npm install @seemann/princss</code></div>`);
await page.waitForFunction(() => document.images[0].complete);
await page.screenshot({ path: publicFile('og.png') });

await browser.close();
