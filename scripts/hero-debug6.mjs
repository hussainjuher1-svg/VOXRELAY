import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const BASE = process.env.HERO_BASE_URL ?? 'http://localhost:5188/';
const executablePath = await chromium.executablePath();
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath,
  headless: true,
  defaultViewport: { width: 1440, height: 900 },
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/chromium-libs/lib' },
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
await new Promise((r) => setTimeout(r, 3000));
const out = await page.evaluate(() => {
  const girl = document.querySelector('.hero2 svg.girl');
  const gr = girl.getBoundingClientRect();
  const cs = getComputedStyle(girl);
  const res = {
    girlRect: { x: Math.round(gr.x), y: Math.round(gr.y), w: Math.round(gr.width), h: Math.round(gr.height) },
    girlCssWidth: cs.width,
    girlOverflow: cs.overflow,
    at400_200: document.elementsFromPoint(400, 200).slice(0, 4).map((e) => e.tagName + '.' + (e.getAttribute?.('class') ?? '')),
    at700_180: document.elementsFromPoint(700, 180).slice(0, 4).map((e) => e.tagName + '.' + (e.getAttribute?.('class') ?? '')),
    at1200_200: document.elementsFromPoint(1200, 200).slice(0, 4).map((e) => e.tagName + '.' + (e.getAttribute?.('class') ?? '')),
  };
  // Largest bounding boxes inside the girl svg
  const paths = [...girl.querySelectorAll('path')].map((p) => {
    const r = p.getBoundingClientRect();
    return { d0: (p.getAttribute('d') ?? '').slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
  }).sort((a, b) => b.w - a.w);
  res.largestPaths = paths.slice(0, 5);
  const bird = document.querySelector('.hero2 svg.bird');
  if (bird) { const br = bird.getBoundingClientRect(); res.birdRect = { x: Math.round(br.x), y: Math.round(br.y), w: Math.round(br.width), h: Math.round(br.height) }; res.birdCss = { position: getComputedStyle(bird).position, width: getComputedStyle(bird).width }; }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
