const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/home/user/browsers/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 700, height: 400 }, deviceScaleFactor: 1 })).newPage();
  const logs = []; page.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await page.goto('http://127.0.0.1:8123/index.html'); await page.waitForTimeout(1500);
  await page.click('#goTouch'); await page.waitForTimeout(800);
  for (const [name, F] of [['calm', {}], ['roar', { jaw: 0.9, brow: 0.8 }], ['smile', { smile: 0.9 }], ['surprise', { browUp: 0.9, wide: 0.8, jaw: 0.3 }], ['puff', { puff: 0.9, pucker: 0.6 }], ['blink', { blinkL: 1, blinkR: 1 }]]) {
    await page.evaluate((F) => { const g = window.__kd.game; g.paused = true; const k = g.king; for (let i = 0; i < 20; i++) k.expression({ vis: true, ...F }, 0.1); k.root.updateMatrixWorld(true);
      const THREE_hp = k.head.localToWorld(k.head.position.clone().set(0, 0.1, 0)); const c = g.camera; c.position.set(THREE_hp.x, THREE_hp.y + 0.03, THREE_hp.z - 0.6); c.lookAt(THREE_hp); c.fov = 30; c.updateProjectionMatrix(); }, F);
    await page.waitForTimeout(700); await page.screenshot({ path: `/tmp/face-${name}.png`, clip: { x: 200, y: 50, width: 300, height: 300 } });
  }
  console.log(logs.join('\n')); await browser.close();
})();
