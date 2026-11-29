import { test, expect, type Page } from '@playwright/test';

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
    await page.getByRole('button', { name: /One question \+ reflection/ }).click();
    await page.getByLabel('Your question', { exact: true }).fill('What is something you want to accomplish?');
    const image = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 200; const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#164e63'; ctx.fillRect(0, 0, 600, 200); ctx.fillStyle = 'white'; ctx.font = '32px sans-serif'; ctx.fillText('What will you accomplish?', 60, 110); return canvas.toDataURL().split(',')[1]; });
    await page.getByLabel('Question picture').setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    await expect(page.getByAltText('Question preview')).toBeVisible();
    await page.getByRole('button', { name: 'Create reflection room' }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    await expect(page.getByAltText('QR Code')).toHaveAttribute('src', /^data:image\/png/);
    await expect(page.getByRole('button', { name: 'Start question' })).toBeDisabled();
    for (const [i, phone] of phones.entries()) {
      await phone.goto(`/join/${code}`);
      await phone.getByRole('button', { name: /Find Game/ }).click();
      await phone.getByPlaceholder('Enter your name...').fill(['Ana', 'Ben', 'Cam'][i]);
      await phone.getByRole('button', { name: /Join Game!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
      await expect(phone.getByText("You're in! Waiting for the host.")).toBeVisible();
    }
    await page.screenshot({ path: 'test-results/tv-lobby.png', fullPage: true });
    await page.getByRole('button', { name: 'Start question' }).click();
    await expect(page.getByText('Answer on your phone')).toBeVisible();
    for (const [i, phone] of phones.slice(0, 2).entries()) {
      await phone.getByLabel('Your anonymous answer').fill(['Learn to play piano', 'Run a marathon'][i]);
      await phone.getByRole('button', { name: 'Submit answer' }).click();
      await expect(phone.getByText('Answer submitted. Watch the TV!')).toBeVisible();
    }
    // A refreshed phone retains its submission, and rejoining does not reset identity.
    await phones[0].reload();
    await expect(phones[0].getByText('Answer submitted. Watch the TV!')).toBeVisible();
    await phones[0].evaluate(async code => { const h = await import(String('/tests/browser/firebaseHarness.ts')); await h.retryAnswer(code); }, code);
    await expect(page.getByText('2 of 3 answers received')).toBeVisible();
    await phones[0].goto(`/join/${code}`); await phones[0].getByRole('button', { name: /Find Game/ }).click();
    await expect(phones[0]).toHaveURL(`/play/${code}`);
    await page.screenshot({ path: 'test-results/tv-question.png', fullPage: true });
    await expect(page.getByRole('timer')).not.toHaveText('0s');
    await expire(page, code);
    await expect(page.getByRole('heading', { name: 'Who wrote this?' })).toBeVisible();
    for (let round = 0; round < 2; round++) {
      const content = await page.locator('blockquote').innerText();
      const authorIndex = content.includes('piano') ? 0 : 1;
      await expect(phones[authorIndex].getByText('This is your answer.', { exact: false })).toBeVisible();
      for (const [i, phone] of phones.entries()) if (i !== authorIndex) {
        await phone.getByRole('button', { name: new RegExp(['Ana', 'Ben'][authorIndex]) }).click();
        await expect(phone.getByText('Guess locked in. Watch the TV!')).toBeVisible();
      }
      await phones[2].screenshot({ path: `test-results/phone-vote-${round}.png`, fullPage: true });
      await phones[2].evaluate(async code => { const h = await import(String('/tests/browser/firebaseHarness.ts')); const s = await h.state(code); await h.retryGuess(code, s.participant_ids[0]); }, code);
      await expire(page, code);
      await expect(page.getByText('Who did everyone vote for?')).toBeVisible();
      await expect(page.getByText('2 votes in total.', { exact: false })).toBeVisible();
      await page.screenshot({ path: `test-results/tv-graph-${round}.png`, fullPage: true });
      await expire(page, code);
      await expect(page.getByText('Speak out loud.', { exact: false })).toBeVisible();
      await expect(page.getByRole('timer')).toHaveCount(0);
      await page.reload();
      await expect(page.getByText('Speak out loud.', { exact: false })).toBeVisible();
      // Even an old phase timestamp cannot advance an untimed discussion.
      await expire(page, code);
      await expect(page.getByText('Speak out loud.', { exact: false })).toBeVisible();
      await page.screenshot({ path: `test-results/tv-reflection-${round}.png`, fullPage: true });
      await page.getByRole('button', { name: round === 0 ? 'Next person' : 'Finish reflection' }).click();
      if (round === 0) await expect(page.getByRole('heading', { name: 'Who wrote this?' })).toBeVisible();
    }
    await expect(page.getByText('Every answer has a story.')).toBeVisible();
    await expect(page.getByText('2 of 3 people answered.', { exact: false })).toBeVisible();
    await expect(page.getByText('4 votes in total.', { exact: false })).toBeVisible();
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
    await page.getByRole('button', { name: /One question \+ reflection/ }).click();
    await page.getByLabel('Your question', { exact: true }).fill('A text-only question for timeout testing');
    await page.getByRole('button', { name: 'Create reflection room' }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    for (const [i, phone] of phones.slice(0, 2).entries()) {
      await phone.goto(`/join/${code}`); await phone.getByRole('button', { name: /Find Game/ }).click();
      await phone.getByPlaceholder('Enter your name...').fill(`Timeout ${i + 1}`);
      await phone.getByRole('button', { name: /Join Game!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
    }
    await page.getByRole('button', { name: 'Start question' }).click();
    await expect(page.getByText('Answer on your phone')).toBeVisible();
    const started = Date.now();
    await phones[2].goto(`/join/${code}`); await phones[2].getByRole('button', { name: /Find Game/ }).click();
    await expect(phones[2].getByText('This question has started.', { exact: false })).toBeVisible();
    await phones[2].goto(`/screen/${code}`);
    await expect(phones[2].getByText('Answer on your phone')).toBeVisible();
    await expect(phones[2].getByRole('button', { name: 'Next person' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('Answer on your phone')).toBeVisible();
    await expect(page.getByText('No answers this time.')).toBeVisible({ timeout: 70000 });
    expect(Date.now() - started).toBeGreaterThan(57000);
    await expect(page.getByText('No votes were submitted.', { exact: false })).toBeVisible();
    await expire(page, code);
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByText('No answers this time.')).toBeVisible();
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
    await page.getByRole('button', { name: 'Start Game', exact: true }).click();
    await page.getByRole('button', { name: /Choose Avatar/ }).click();
    await page.getByRole('button', { name: /Create Game!/ }).click();
    await expect(page).toHaveURL(/\/screen\/[A-Z2-9]{6}/);
    code = page.url().split('/').pop()!;
    for (const [i, phone] of phones.entries()) {
      await phone.goto(`/join/${code}`); await phone.getByRole('button', { name: /Find Game/ }).click();
      await phone.getByPlaceholder('Enter your name...').fill(`Classic ${i + 1}`);
      await phone.getByRole('button', { name: /Join Game!/ }).click();
      await expect(phone).toHaveURL(`/play/${code}`);
    }
    await page.getByRole('button', { name: /Start Game!/ }).click();
    await expect(phones[0].getByPlaceholder('Type your answer here...')).toBeVisible({ timeout: 20000 });
    await phones[0].getByPlaceholder('Type your answer here...').fill('Classic answer check');
    await phones[0].getByRole('button', { name: /Submit Anonymously/ }).click();
    await expect(phones[0].getByText('Answer submitted!', { exact: true })).toBeVisible();
  } finally {
    if (code) await cleanup(page, code);
    await Promise.all(contexts.map(c => c.close()));
  }
});
