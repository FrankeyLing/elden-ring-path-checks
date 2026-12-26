import assert from 'node:assert/strict';

export function browserProfile(name) {
  const sizes = {desktop: [1440, 960, 1], phone: [390, 844, 3], tablet: [820, 1180, 2]};
  assert(Object.hasOwn(sizes, name), 'Unsupported viewport');
  const [width, height, deviceScaleFactor] = sizes[name];
  const viewport = {width, height};
  if (name === 'desktop') return {viewport};
  return {viewport, screen: viewport, deviceScaleFactor, hasTouch: true, isMobile: true};
}

function desktopInput(page) {
  return {
    select: control => control.click(),
    async drag(x, y, dx, dy) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, {steps: 20});
      await page.mouse.up();
    },
  };
}

// Observe input at the document, including touches captured by the draggable handle.
// 在文档上核对浏览器实际发出的触摸事件，包括被面板把手捕获的触点。
function observeTouches() {
  const counts = {touch: 0, mouse: 0, mapMoves: 0, handleMoves: 0};
  document.addEventListener('pointerdown', event => {
    if (!event.isTrusted) return;
    if (event.pointerType === 'touch') counts.touch++;
    if (event.pointerType === 'mouse') counts.mouse++;
  }, true);
  document.addEventListener('touchmove', event => {
    if (!event.isTrusted) return;
    if (event.target.closest('#map')) counts.mapMoves++;
    if (event.target.closest('#handle')) counts.handleMoves++;
  }, {capture: true, passive: true});
  window.readTrialTouches = () => ({
    ...counts, width: innerWidth, height: innerHeight, scale: devicePixelRatio,
    coarse: matchMedia('(pointer: coarse)').matches, contacts: navigator.maxTouchPoints,
  });
}

export async function browserInput(page, options) {
  if (!options.hasTouch) return desktopInput(page);
  await page.addInitScript(observeTouches);
  const session = await page.context().newCDPSession(page);
  return {
    select: control => control.tap(),
    async drag(x, y, dx, dy) {
      // Send real browser input instead of fabricating events on the target element.
      // 由浏览器分派触摸动作，保留命中测试、手势识别和指针捕获。
      const move = (type, step) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: [{id: 0, x: x + dx * step / 20, y: y + dy * step / 20}],
      });
      await move('touchStart', 0);
      try {
        for (let i = 1; i <= 20; i++) await move('touchMove', i);
      } finally {
        await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
      }
    },
    read: () => page.evaluate(() => window.readTrialTouches()),
  };
}

export function checkTouchEvidence(data, options) {
  assert.equal(data.width, options.viewport.width);
  assert.equal(data.height, options.viewport.height);
  assert.equal(data.scale, options.deviceScaleFactor);
  assert(data.coarse && data.contacts > 0 && data.touch > 2, 'Missing touch input');
  assert.equal(data.mouse, 0, 'Unexpected mouse input during touch trial');
  assert(data.mapMoves && data.handleMoves, 'Missing map or panel drag');
}
