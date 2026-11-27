const puppeteer = require(process.env.PUPPETEER_CORE || 'puppeteer-core');
(async () => {
  const dir = process.argv[2], mode = process.argv[3] || 'test', shot = process.argv[4];
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 760, height: 220, deviceScaleFactor: 2 });
  page.on('console', m => console.log('console:', m.type(), m.text()));
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.goto('file://' + dir + '/bench.html?mode=' + mode);
  await page.waitForFunction(() => document.title === 'DONE', { timeout: 60000 });
  console.log(await page.$eval('#result', e => e.textContent));
  if (shot) { await page.$eval('#result', e => e.remove()); await page.screenshot({ path: shot }); }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
