const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/home/user/browsers/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 812, height: 375 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const logs = []; page.on('pageerror', (e) => logs.push('ERR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await page.goto('http://127.0.0.1:8123/index.html'); await page.waitForTimeout(1500);
  await page.click('#goTouch'); await page.waitForTimeout(800);
  await page.evaluate(() => { const g = window.__kd.game; g.state = 'wave'; g.queue = []; g.stateT = 0; g.kIdx = 4;
    const put = (type, x, z, boss) => { const e = g.spawn(type, boss); e.root.position.set(x, 0, z); e.speed = 0.0001; e.cd = 99; return e; };
    put('elephant', -4, -9); put('rider', 3.5, -7); put('soldier', 1.4, -3.2); put('spear', -1.6, -3.6); put('archer', 5, -11); put('shield', 0, -5.2); put('boss', 2.2, -10, { name: 'Test', hp: 30 });
    window.__kd.advance(0.6); });
  await page.waitForTimeout(1500); await page.screenshot({ path: '/tmp/look1.png' });
  await page.evaluate(() => { const g = window.__kd.game; g.camera.position.set(3, 2.4, -1); g.camPos.set(0.5, 2.2, -0.5); g.camLook.set(0, 1.2, -8); g.paused = true; g.camera.lookAt(0, 1.3, -6); });
  await page.waitForTimeout(1200); await page.screenshot({ path: '/tmp/look2.png' });
  // king close-up from the front
  await page.evaluate(() => { const g = window.__kd.game; g.camera.position.set(1.2, 1.7, -2.4); g.camera.lookAt(0, 1.35, 0); });
  await page.waitForTimeout(1200); await page.screenshot({ path: '/tmp/look3.png' });
  console.log(logs.join('\n')); await browser.close();
})();
