import { test, expect, type Page } from '@playwright/test';

test.skip(process.env.LIVE_GAME_TEST !== '1', 'Opt-in Firebase integration test.');
async function expire(page: Page, code: string) {
  await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.expire(c); }, code);
}
async function fitsTV(page: Page, name: string) {
  for (const size of [{ width: 3840, height: 2160 }, { width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await page.screenshot({ path: `test-results/24-${name}-${size.width}.png`, fullPage: true });
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, viewport: innerHeight }));
    expect(dimensions.width, `${name}: horizontal overflow`).toBeLessThanOrEqual(size.width);
    expect(dimensions.height, `${name}: TV vertical overflow`).toBeLessThanOrEqual(size.height);
    const bounds = await page.locator('.reflection-tv').boundingBox();
    expect(bounds!.width).toBeGreaterThan(size.width * .9);
  }
}

test('24 players: concurrent joins and answers, 552 votes, complete TV and phone flow', async ({ browser, page }) => {
  test.setTimeout(600000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const contexts = await Promise.all(Array.from({ length: 24 }, () => browser.newContext({ viewport: { width: 360, height: 800 } })));
  const phones = await Promise.all(contexts.map(c => c.newPage()));
  phones.forEach(p => p.on('pageerror', e => errors.push(e.message)));
  const names = phones.map((_, i) => `MaríaFernanda${String(i + 1).padStart(2, '0')}`);
  let code = '';
  try {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    await page.getByRole('button', { name: /Una pregunta \+ reflexión/ }).click();
    await page.getByRole('button', { name: 'Crear sala familiar' }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    await Promise.all(phones.map(async (phone, i) => {
      await phone.goto(`/join/${code}`);
      await phone.getByRole('button', { name: /Buscar sala/ }).click();
      await phone.getByPlaceholder('Escribe tu nombre...').fill(names[i]);
    }));
    await Promise.all(phones.map(async phone => {
      await phone.getByRole('button', { name: /Entrar al juego!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`, { timeout: 90000 });
    }));
    await expect(page.getByText('Jugadores · 24')).toBeVisible();
    await expect(page.locator('.player-grid > *')).toHaveCount(24);
    await fitsTV(page, 'lobby');
    await page.getByRole('button', { name: 'Comenzar pregunta' }).click();
    await fitsTV(page, 'question');
    await Promise.all(phones.map(async (phone, i) => {
      await phone.getByLabel('Tu respuesta anónima').fill(`Respuesta ${i + 1}: aprender a tocar guitarra y compartir más tiempo con mi familia.`);
      await phone.getByRole('button', { name: 'Enviar respuesta' }).click();
    }));
    await expect(page.getByRole('heading', { name: '¿Quién escribió esto?' })).toBeVisible({ timeout: 15000 });
    for (let round = 0; round < 24; round++) {
      await expect(page.getByRole('heading', { name: '¿Quién escribió esto?' })).toBeVisible({ timeout: 15000 });
      await expect(page.getByText(`Respuesta ${round + 1} de 24`, { exact: true })).toBeVisible();
      await expect(page.getByTestId('vote-row')).toHaveCount(0);
      const answer = await page.locator('blockquote').innerText();
      const author = Number(answer.match(/Respuesta (\d+):/)![1]) - 1;
      if (round === 0) {
        await fitsTV(page, 'guess');
        const voter = phones[(author + 1) % 24];
        await expect(voter.locator('.reflection-phase-content button')).toHaveCount(23);
        await voter.locator('.reflection-phase-content button').last().scrollIntoViewIfNeeded();
        await expect(voter.locator('.reflection-phase-content button').last()).toBeInViewport();
        await voter.screenshot({ path: 'test-results/24-phone-voting.png', fullPage: true });
      }
      await Promise.all(phones.map(async (phone, i) => {
        if (i === author) return;
        await phone.getByRole('button', { name: new RegExp(names[author]) }).click();
      }));
      await expect(page.getByText(`Respuesta ${round === 23 ? 1 : round + 2} de 24`, { exact: true })).toBeVisible({ timeout: 15000 });
    }
    expect(await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); return h.voteCount(c); }, code)).toBe(552);
    for (let round = 0; round < 24; round++) {
      await expect(page.getByText('¿Por quién votaron?')).toBeVisible();
      await expect(page.getByText('23 votos en total.', { exact: false })).toBeVisible();
      await expect(page.getByTestId('vote-row')).toHaveCount(6);
      if (round === 0) await fitsTV(page, 'graph');
      await page.getByRole('button', { name: 'Continuar a la reflexión →' }).click();
      await expect(page.getByText('Comparte en voz alta.', { exact: false })).toBeVisible();
      await expect(page.getByRole('timer')).toHaveCount(0);
      if (round === 0) await fitsTV(page, 'discussion');
      await page.getByRole('button', { name: round === 23 ? 'Terminar conversación' : 'Siguiente persona' }).click();
    }
    await expect(page.getByTestId('vote-row')).toHaveCount(0);
    for (let i = 0; i < 24; i++) {
      await expect(page.getByText(`Página ${i + 1} de 24`, { exact: true })).toBeVisible();
      await expect(page.locator('article')).toHaveCount(1);
      if (i === 0) await fitsTV(page, 'final-answers');
      if (i < 23) await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    }
    await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
    for (const phone of phones) expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    expect(errors).toEqual([]);
  } finally {
    if (code) await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.cleanup(c); }, code);
    await Promise.all(contexts.map(c => c.close()));
  }
});
