const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const exe = '/home/user/browsers/chrome-headless-shell-linux64/chrome-headless-shell';
  const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const sizes = (process.env.SIZES || '375x667,812x375').split(',');
  for (const sz of sizes) {
    const [w, h] = sz.split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); const logs = [];
    page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`)); page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
    await page.goto('http://127.0.0.1:8123/index.html'); await page.waitForTimeout(2500);
    const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, card: document.querySelector('#start .card').getBoundingClientRect().width }));
    await page.screenshot({ path: `/tmp/shot-${process.env.DUO ? 'duo-' : ''}${sz}-menu.png` });
    if (process.env.MODE === 'cam') {
      await page.click(process.env.DUO ? '#goCam2' : '#goCam'); await page.waitForTimeout(+(process.env.WAIT || 20000));
      await page.screenshot({ path: `/tmp/shot-${process.env.DUO ? 'duo-' : ''}${sz}-cam.png` });
      logs.push('loadSteps: ' + await page.textContent('#loadSteps') + ' err:' + await page.textContent('#err') + ' calib:' + await page.textContent('#calibTxt'));
    } else {
      if (process.env.DUO) await page.evaluate(() => window.__kd.demo2()); else await page.click('#goDemo'); await page.waitForTimeout(1500);
      for (const [i, sec] of (process.env.STEPS || '12,10,25').split(',').entries()) {
        await page.evaluate((s) => window.__kd.advance(s), +sec); await page.waitForTimeout(1800);
        await page.screenshot({ path: `/tmp/shot-${process.env.DUO ? 'duo-' : ''}${sz}-demo${i}.png` });
        logs.push('state ' + JSON.stringify(await page.evaluate(() => { const g = window.__kd.game; return { st: g.state, k: g.kIdx, w: g.waveIdx, hp: Math.round(g.hp), sc: g.score, en: g.enemies.length, types: g.enemies.map((e) => e.type + ':' + e.state).join(' ') }; })));
      }
    }
    console.log(sz, JSON.stringify(ov)); console.log(logs.slice(0, 25).join('\n'));
    await ctx.close();
  }
  await browser.close();
})();
