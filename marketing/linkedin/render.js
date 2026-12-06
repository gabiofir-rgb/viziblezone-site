'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');

const pageURL = pathToFileURL(path.join(__dirname, 'animation.html')).href + '?capture';
const launch = () => chromium.launch(process.env.VZ_CHROME ? { executablePath: process.env.VZ_CHROME } : {});
const run = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd: __dirname });

async function record(browser, dir, name, width, height) {
  const size = { width, height };
  const context = await browser.newContext({ viewport: size, recordVideo: { dir, size } });
  const page = await context.newPage();
  const video = page.video();
  // A paper-coloured leader gives an exact edit point regardless of startup time.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.body.style.backgroundColor = 'var(--paper)';
      document.querySelector('main').style.visibility = 'hidden';
    });
  });
  await page.goto(pageURL);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    document.body.style.backgroundColor = '';
    document.querySelector('main').style.visibility = '';
    window.film.play();
  });
  await page.waitForTimeout(65750);
  await context.close();
  const raw = await video.path();
  // Read the upper-left pixel at the recording's native 25 frames per second.
  const samples = run('-i', raw, '-t', '10', '-vf', 'crop=2:2:0:0,scale=1:1,format=gray', '-f', 'rawvideo', 'pipe:1');
  const start = samples.findIndex((v, i) => i > 0 && samples[i-1] > 180 && v < 48);
  if (start < 0) throw Error('Recording leader missing');
  run('-i', raw, '-ss', String(start / 25), '-t', '65', '-an', '-c:v', 'libx264', '-threads', '3',
      '-preset', 'fast', '-crf', '18', '-maxrate', '3300k', '-bufsize', '5000k',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', name + '.mp4');
}
async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vz-film-'));
  const browser = await launch();
  try {
    for (const [name,width,height] of [['landscape',1920,1080],['square',1080,1080]]) {
      await record(browser, dir, name, width, height);
    }
    const times = [3,9,16,23.5,30.5,38.5,48,56.5,62.5];
    times.forEach((s,i) => run('-ss', String(s), '-i', 'landscape.mp4', '-frames:v', '1',
        '-vf', 'scale=480:270', path.join(dir, i+'.png')));
    run('-i', path.join(dir,'%d.png'), '-vf', 'tile=3x3', '-frames:v', '1', 'contact-sheet.png');
    for (const [name,width,height] of [['personal',1584,396],['company',1128,191]]) {
      const page = await browser.newPage({ viewport: {width,height} });
      await page.goto(pageURL);
      await page.evaluate(async () => {window.film.banner(); await document.fonts.ready});
      await page.screenshot({path:path.join(__dirname,name+'.png')});
      await page.close();
    }
  } finally {
    await browser.close();
    fs.rmSync(dir, {recursive:true,force:true});
  }
}
if (require.main === module) main().catch(e=>{console.error(e);process.exitCode=1});
module.exports = {launch,pageURL};
