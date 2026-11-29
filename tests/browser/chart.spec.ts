import { test, expect } from '@playwright/test';
test.skip(process.env.TEST_BASE_URL !== 'http://127.0.0.1:3001', 'Local emulator only');
test('24-person vertical graph stays manual and fits TV sizes', async ({ page, browser }) => {
 let code = '';
 const spectator = await browser.newPage();
 try {
  await page.goto('/');
  await page.getByRole('button', { name: /Una pregunta \+ reflexión/ }).click();
  await page.getByRole('button', { name: 'Crear sala familiar' }).click();
  await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
  code = page.url().split('/').pop()!;
  await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.seedChart(c); }, code);
  await expect(page.getByText('¿Por quién votaron?')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
  for (const size of [{width:1280,height:720},{width:1920,height:1080},{width:3840,height:2160}]) {
   await page.setViewportSize(size);
   await page.screenshot({path:`test-results/bars-${size.width}.png`,fullPage:true});
   expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(size.height);
   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  }
  const names = new Set<string>();
  for (let p = 0; p < 4; p++) {
   await expect(page.getByTestId('vote-row')).toHaveCount(6);
   (await page.locator('.vote-label').allTextContents()).forEach(n => names.add(n));
   if (p < 3) await page.getByRole('button',{name:'Más jugadores →'}).click();
  }
  expect(names.size).toBe(24);
  await spectator.goto(page.url());
  await expect(spectator.getByText('¿Por quién votaron?')).toBeVisible();
  await expect(spectator.getByRole('button',{name:'Continuar a la reflexión →'})).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('¿Por quién votaron?')).toBeVisible();
  await page.getByRole('button',{name:'Continuar a la reflexión →'}).click();
  await expect(page.getByText('Comparte en voz alta.',{exact:false})).toBeVisible();
 } finally {
  if (code) await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.cleanup(c); }, code);
  await spectator.close();
 }
});
