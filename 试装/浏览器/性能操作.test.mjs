import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {launch} from './本机服务.mjs';
import {browserInput, browserProfile, checkTouchEvidence} from './性能操作.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const fixture = '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<style>div {height: 100px;touch-action: none} button {min-height: 50px}</style>' +
  '<div id="map"></div><div id="handle"></div><button>选中</button>';

for (const profile of ['desktop', 'phone', 'tablet']) {
  test(profile + ' delivers input through the browser / 核验浏览器实际分派的输入', async () => {
    const options = browserProfile(profile);
    const context = await browser.newContext(options);
    try {
      const page = await context.newPage();
      const input = await browserInput(page, options);
      await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(fixture));
      await page.evaluate(() => {
        window.observed = [];
        document.addEventListener('pointerdown', e => { if (e.isTrusted) window.observed.push(e.pointerType); });
      });
      await input.select(page.getByRole('button', {name: '选中'}));
      await input.drag(44, 44, 55, 5);
      await input.drag(44, 144, 5, 44);
      const events = await page.evaluate(() => window.observed);
      assert.deepEqual(events, Array(3).fill(profile === 'desktop' ? 'mouse' : 'touch'));
      if (profile === 'desktop') return;
      const data = await input.read();
      checkTouchEvidence(data, options);
      for (const mismatch of [{mouse: 1}, {touch: 0}, {mapMoves: 0}, {handleMoves: 0}, {scale: 1}, {coarse: false}]) {
        assert.throws(() => checkTouchEvidence({...data, ...mismatch}, options), assert.AssertionError);
      }
    } finally {
      await context.close();
    }
  });
}
