// npm install --no-save playwright@1.56.1 && npx playwright install chromium
// npm run build && npm run preview -- --port 4180  (in a second terminal: node tests/start.browser.mjs)
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4180/';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 375, height: 740 } : { width: 800, height: 450 };
    const page = await browser.newPage({ hasTouch: touch, viewport });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(60000);
    if (touch) await page.addInitScript(() => { window.AudioContext = undefined; });
    await page.goto(url);
    const start = page.getByRole('button', { name: 'START ENGINE' });
    await page.locator('#start:enabled').waitFor();
    assert.equal(await page.locator('#loading').isVisible(), false);
    assert.equal(await page.locator('#hud').isVisible(), false);
    if (touch) await start.tap(); else await start.click();
    // Check layout, not just .hidden: Chromium can show a hidden flex container.
    await page.locator('#menu').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#menu').evaluate(e => getComputedStyle(e).display), 'none');
    assert.equal(await page.locator('#hud').isVisible(), true);
    assert.equal(await page.locator('#touch').isVisible(), touch);
    if (touch) {
      assert.ok(await page.locator('#touch button').evaluateAll(buttons => buttons.every(b => {
        const r = b.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b;
      })));
    } else await page.keyboard.down('w');
    await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 0);
    assert.deepEqual(errors, []);
    console.log(touch ? 'touch + no audio: passed' : 'desktop + keyboard: passed');
    await page.close();
  }
} finally { await browser.close(); }
