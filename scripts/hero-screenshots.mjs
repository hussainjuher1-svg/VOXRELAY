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

async function shoot(name, width, height, { waitMs = 3200 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 700 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise((r) => setTimeout(r, waitMs));
  // Let the rotating-word fade settle so the capture isn't mid-animation.
  await page.waitForFunction(
    () => {
      const w = document.querySelector('.hero2 .word');
      return !w || Number(getComputedStyle(w).opacity) > 0.9;
    },
    { timeout: 9000 },
  ).catch(() => {});
  const hero = await page.evaluate(() => {
    const el = document.querySelector('.hero2');
    if (!el) return { found: false };
    const rect = el.getBoundingClientRect();
    const word = el.querySelector('.word')?.textContent;
    const label = el.querySelector('.bar .st b')?.textContent;
    const pressed = [...el.querySelectorAll('.it')].map((b) => b.getAttribute('aria-pressed'));
    return {
      found: true,
      height: Math.round(rect.height),
      k: el.style.getPropertyValue('--k'),
      ready: el.classList.contains('ready'),
      word,
      label,
      pressed,
    };
  });
  await page.screenshot({ path: `screenshots/${name}.png` });
  console.log(name, JSON.stringify(hero), errors.length ? `ERRORS: ${errors.slice(0, 3).join(' | ')}` : '');
  await page.close();
}

await shoot('hero-desktop', 1440, 900);
await shoot('hero-desktop-ready', 1440, 900, { waitMs: 9000 });
await shoot('hero-mobile', 390, 844, { waitMs: 3200 });
await browser.close();
