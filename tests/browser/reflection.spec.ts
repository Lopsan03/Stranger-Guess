import { test, expect, type Page } from '@playwright/test';
import { FAMILY_QUESTION, FAMILY_REFLECTION } from '../../src/lib/familyDefaults';

// Opt-in: these tests create isolated rooms in the configured Firebase project and clean them up.
test.skip(process.env.LIVE_GAME_TEST !== '1', 'Set LIVE_GAME_TEST=1 to run against Firebase.');
async function expire(page: Page, code: string) {
  await page.evaluate(async code => {
    const harness = await import(String('/tests/browser/firebaseHarness.ts'));
    await harness.expire(code);
  }, code);
}
async function cleanup(page: Page, code: string) {
  await page.evaluate(async code => {
    const harness = await import(String('/tests/browser/firebaseHarness.ts'));
    await harness.cleanup(code);
  }, code);
}
test('TV + phones: image, QR join, answers, votes, manual reflection, refresh, results', async ({ browser, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext({ viewport: { width: 390, height: 844 } })));
  const phones = await Promise.all(contexts.map(c => c.newPage()));
  let code = '';
  try {
    await page.goto('/');
    await page.getByRole('button', { name: /Una pregunta \+ reflexión/ }).click();
    await expect(page.getByRole("textbox", { name: "Pregunta para responder", exact: true })).toHaveValue(FAMILY_QUESTION);
    await expect(page.getByRole("textbox", { name: "Pregunta para conversar", exact: true })).toHaveValue(FAMILY_REFLECTION);
    await expect(page.getByLabel("Tiempo para responder")).toHaveValue("180");
    await page.getByRole("textbox", { name: "Pregunta para conversar", exact: true }).fill("Cambio temporal");
    await page.getByRole("button", { name: "Restaurar preguntas de la familia" }).click();
    await expect(page.getByRole("textbox", { name: "Pregunta para conversar", exact: true })).toHaveValue(FAMILY_REFLECTION);
    const image = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 200; const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#164e63'; ctx.fillRect(0, 0, 600, 200); ctx.fillStyle = 'white'; ctx.font = '32px sans-serif'; ctx.fillText('¿Qué te gustaría lograr?', 60, 110); return canvas.toDataURL().split(',')[1]; });
    await page.getByLabel('Imagen de la pregunta').setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    await expect(page.getByAltText("Vista previa de la pregunta")).toBeVisible();
    await page.getByRole('button', { name: "Crear sala familiar" }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    await expect(page.getByAltText("Código QR")).toHaveAttribute('src', /^data:image\/png/);
    await expect(page.getByRole('button', { name: "Comenzar pregunta" })).toBeDisabled();
    for (const [i, phone] of phones.entries()) {
      await phone.goto(`/join/${code}`);
      await phone.getByRole('button', { name: /Buscar sala/ }).click();
      await phone.getByPlaceholder("Escribe tu nombre...").fill(['Ana', 'Ben', 'Cam'][i]);
      await phone.getByRole('button', { name: /Entrar al juego!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
      await expect(phone.getByText("¡Ya estás dentro! Esperando al anfitrión.")).toBeVisible();
    }
    await page.screenshot({ path: 'test-results/tv-lobby.png', fullPage: true });
    await page.getByRole('button', { name: "Comenzar pregunta" }).click();
    await expect(page.getByText("Responde en tu celular")).toBeVisible();
    // Failed sends must preserve the draft and never claim that it was saved.
    await phones[0].context().setOffline(true);
    await phones[0].getByLabel('Tu respuesta anónima').fill('Mi respuesta sin conexión');
    await phones[0].getByRole('button', { name: 'Enviar respuesta' }).click();
    await expect(phones[0].getByRole('alert')).toBeVisible({ timeout: 15000 });
    await expect(phones[0].getByLabel('Tu respuesta anónima')).toHaveValue('Mi respuesta sin conexión');
    await expect(phones[0].getByText('¡Respuesta enviada! Mira la televisión.')).toHaveCount(0);
    await phones[0].context().setOffline(false);
    for (const [i, phone] of phones.slice(0, 2).entries()) {
      await phone.getByLabel("Tu respuesta anónima").fill(['Aprender a tocar piano', 'Correr un maratón'][i]);
      await phone.getByRole('button', { name: "Enviar respuesta" }).click();
      await expect(phone.getByText("¡Respuesta enviada! Mira la televisión.")).toBeVisible();
    }
    // A refreshed phone retains its submission, and rejoining does not reset identity.
    await phones[0].reload();
    await expect(phones[0].getByText("¡Respuesta enviada! Mira la televisión.")).toBeVisible();
    await phones[0].evaluate(async code => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.retryAnswer(code); }, code);
    await expect(page.getByText('2 de 3 respuestas recibidas')).toBeVisible();
    await phones[0].goto(`/join/${code}`); await phones[0].getByRole('button', { name: /Buscar sala/ }).click();
    await expect(phones[0]).toHaveURL(`/play/${code}`);
    await page.screenshot({ path: 'test-results/tv-question.png', fullPage: true });
    await expect(page.getByRole('timer')).not.toHaveText('0:00');
    await expire(page, code);
    await expect(page.getByRole('heading', { name: "¿Quién escribió esto?" })).toBeVisible();
    for (let round = 0; round < 2; round++) {
      const content = await page.locator('blockquote').innerText();
      const authorIndex = content.includes('piano') ? 0 : 1;
      await expect(phones[authorIndex].getByText('Esta es tu respuesta.', { exact: false })).toBeVisible();
      for (const [i, phone] of phones.entries()) if (i !== authorIndex) {
        await phone.getByRole('button', { name: new RegExp(['Ana', 'Ben'][authorIndex]) }).click();
      }
      await phones[2].screenshot({ path: `test-results/phone-vote-${round}.png`, fullPage: true });
      if (round === 0) await expect(page.getByText('Respuesta 2 de 2', { exact: true })).toBeVisible();
      await expect(page.getByTestId('vote-row')).toHaveCount(round === 0 ? 0 : 3);
    }
    for (let round = 0; round < 2; round++) {
      await expect(page.getByText("¿Por quién votaron?")).toBeVisible();
      await expect(page.getByText('2 votos en total.', { exact: false })).toBeVisible();
      if (round === 0) {
        await page.setViewportSize({ width: 3840, height: 2160 });
        await page.screenshot({ path: 'test-results/tv-small-group-4k.png', fullPage: true });
        expect((await page.locator('.reflection-tv').boundingBox())!.width).toBeGreaterThan(3456);
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(2160);
        await page.setViewportSize({ width: 1920, height: 1080 });
      }
      await page.screenshot({ path: `test-results/tv-graph-${round}.png`, fullPage: true });
      await expire(page, code);
      await page.reload();
      await expect(page.getByRole('timer')).toHaveCount(0);
      await expect(page.getByText('¿Por quién votaron?')).toBeVisible();
      await expect(phones[0].getByRole('button', { name: 'Continuar a la reflexión →' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Continuar a la reflexión →' }).click();
      await expect(page.getByText('Comparte en voz alta.', { exact: false })).toBeVisible();
      await expect(page.getByRole('timer')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: FAMILY_REFLECTION })).toBeVisible();
      await page.reload();
      await expect(page.getByText('Comparte en voz alta.', { exact: false })).toBeVisible();
      // Even an old phase timestamp cannot advance an untimed discussion.
      await expire(page, code);
      await expect(page.getByText('Comparte en voz alta.', { exact: false })).toBeVisible();
      await page.screenshot({ path: `test-results/tv-reflection-${round}.png`, fullPage: true });
      await page.getByRole('button', { name: round === 0 ? "Siguiente persona" : "Terminar conversación" }).click();
      if (round === 0) await expect(page.getByText('¿Por quién votaron?')).toBeVisible();
    }
    await expect(page.getByText("Cada respuesta tiene una historia.")).toBeVisible();
    await expect(page.getByText('2 de 3 personas respondieron.', { exact: false })).toBeVisible();
    await expect(page.locator('article')).toHaveCount(1);
    expect(await page.evaluate(async c => { const h = await import(String('/tests/browser/firebaseHarness.ts')); return h.voteCount(c); }, code)).toBe(4);
    for (const phone of phones) expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    expect(errors).toEqual([]);
    await page.screenshot({ path: 'test-results/tv-final.png', fullPage: true });
  } finally {
    if (code) await cleanup(page, code);
    await Promise.all(contexts.map(c => c.close()));
  }
});

test('real 60-second deadline, late join rejection, spectator safety, and no answers', async ({ browser, page }) => {
  const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext()));
  const phones = await Promise.all(contexts.map(c => c.newPage()));
  let code = '';
  try {
    await page.goto('/');
    await page.getByRole('button', { name: /Una pregunta \+ reflexión/ }).click();
    await page.getByRole("textbox", { name: "Pregunta para responder", exact: true }).fill('Pregunta de prueba sin imagen');
    await page.getByLabel('Tiempo para responder').selectOption('60');
    await page.getByRole('button', { name: "Crear sala familiar" }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    for (const [i, phone] of phones.slice(0, 2).entries()) {
      await phone.goto(`/join/${code}`); await phone.getByRole('button', { name: /Buscar sala/ }).click();
      await phone.getByPlaceholder("Escribe tu nombre...").fill(`Timeout ${i + 1}`);
      await phone.getByRole('button', { name: /Entrar al juego!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
    }
    await page.getByRole('button', { name: "Comenzar pregunta" }).click();
    await expect(page.getByText("Responde en tu celular")).toBeVisible();
    const started = Date.now();
    await phones[2].goto(`/join/${code}`); await phones[2].getByRole('button', { name: /Buscar sala/ }).click();
    await expect(phones[2].getByText('La pregunta ya comenzó.', { exact: false })).toBeVisible();
    await phones[2].goto(`/screen/${code}`);
    await expect(phones[2].getByText("Responde en tu celular")).toBeVisible();
    await expect(phones[2].getByRole('button', { name: "Siguiente persona" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Responde en tu celular")).toBeVisible();
    await expect(page.getByText("Esta vez no hubo respuestas.")).toBeVisible({ timeout: 70000 });
    expect(Date.now() - started).toBeGreaterThan(57000);
    await expect(page.locator('article')).toHaveCount(0);
    await expire(page, code);
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByText("Esta vez no hubo respuestas.")).toBeVisible();
  } finally {
    if (code) await cleanup(page, code);
    await Promise.all(contexts.map(c => c.close()));
  }
});

test('Classic mode still creates, joins, starts, and accepts answers', async ({ browser, page }) => {
  const contexts = await Promise.all([1, 2].map(() => browser.newContext()));
  const phones = await Promise.all(contexts.map(c => c.newPage()));
  let code = '';
  try {
    await page.goto('/');
    await page.getByRole('button', { name: "Juego clásico", exact: true }).click();
    await page.getByRole('button', { name: /Elegir avatar/ }).click();
    await page.getByRole('button', { name: /Crear juego!/ }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    for (const [i, phone] of phones.entries()) {
      await phone.goto(`/join/${code}`); await phone.getByRole('button', { name: /Buscar sala/ }).click();
      await phone.getByPlaceholder("Escribe tu nombre...").fill(`Classic ${i + 1}`);
      await phone.getByRole('button', { name: /Entrar al juego!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
    }
    await page.getByRole('button', { name: /Comenzar juego!/ }).click();
    await expect(phones[0].getByPlaceholder("Escribe tu respuesta aquí...")).toBeVisible({ timeout: 20000 });
    await phones[0].getByPlaceholder("Escribe tu respuesta aquí...").fill('Classic answer check');
    await phones[0].getByRole('button', { name: /Enviar respuesta anónima/ }).click();
    await expect(phones[0].getByText("¡Respuesta enviada!", { exact: true })).toBeVisible();
  } finally {
    if (code) await cleanup(page, code);
    await Promise.all(contexts.map(c => c.close()));
  }
});
