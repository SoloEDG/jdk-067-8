import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = '/tmp/sb-shots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1200);

const info = await page.evaluate(() => ({
  boards: document.querySelectorAll('.sb-board').length,
  breakRings: document.querySelectorAll('.sb-break-ring').length,
  replayCards: document.querySelectorAll('.replay-card').length,
  chips: document.querySelectorAll('.frame-chips .chip').length,
  title: document.title,
  h1: document.querySelector('h1')?.textContent,
  badCaption: document.querySelector('.tone-bad .frame-title strong')?.textContent,
  parity: document.querySelector('.parity-badge strong')?.textContent,
}));
console.log('PAGE INFO', JSON.stringify(info, null, 2));

await page.screenshot({ path: `${OUT}/01-top.png` });
await page.screenshot({ path: `${OUT}/02-full.png`, fullPage: true });

// 滚动到对照区并截图
await page.locator('#compare').scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/03-compare.png` });

// 对照区双卡片分别元素截图
const cards = page.locator('.replay-card');
await cards.nth(0).screenshot({ path: `${OUT}/04-good-card.png` });
await cards.nth(1).screenshot({ path: `${OUT}/05-bad-card-break.png` });

// 交互自检：在主棋盘按方向键把分身走到 M，然后点甲灯“向三”，等待换光断点
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
const before = await page.locator('.phase-pill').textContent();
// 初始 A=(2,3) -> (3,3) R, (4,3) R, (4,2) U, M (5,2) R
for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowRight']) {
  await page.keyboard.press(key);
  await page.waitForTimeout(320);
}
const avatarPos = await page.evaluate(() => {
  const t = document.querySelector('.sb-avatar')?.getAttribute('style') ?? '';
  return t;
});
console.log('AVATAR STYLE', avatarPos);
// 点击灯甲面板中的“甲向三”按钮（dir 2）
const jiaDir3 = page.locator('.lamp-panel').nth(0).locator('.dir-btn').nth(2);
await jiaDir3.click();
await page.waitForTimeout(1100);
const phaseAfter = await page.locator('.phase-pill').textContent();
const breakVisible = await page.locator('.board-card .sb-break-ring').count();
const fallToast = await page.locator('.fall-toast').count();
console.log(JSON.stringify({ before, phaseAfter, breakVisible, fallToast }, null, 2));
await page.screenshot({ path: `${OUT}/06-free-bad-order.png` });

// 重置后走成功序的前半：先点乙向三，再移动分身
await page.locator('.topbar .btn-ghost').first().click();
await page.waitForTimeout(400);
await page.locator('.lamp-panel').nth(1).locator('.dir-btn').nth(2).click(); // 乙向三
await page.waitForTimeout(1100);
for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowRight']) {
  await page.keyboard.press(key);
  await page.waitForTimeout(320);
}
// 甲向三
await page.locator('.lamp-panel').nth(0).locator('.dir-btn').nth(2).click();
await page.waitForTimeout(1100);
for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight']) {
  await page.keyboard.press(key);
  await page.waitForTimeout(320);
}
const winVisible = await page.locator('.win-overlay').count();
const phaseWin = await page.locator('.phase-pill').textContent();
console.log(JSON.stringify({ winVisible, phaseWin }, null, 2));
await page.screenshot({ path: `${OUT}/07-free-good-order.png` });

console.log('CONSOLE ERRORS', errors.length ? errors : 'none');
await browser.close();
