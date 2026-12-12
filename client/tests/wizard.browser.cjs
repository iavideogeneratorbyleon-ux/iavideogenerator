const { chromium, expect } = require('@playwright/test');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(process.env.WIZARD_CLIENT_ROOT || path.join(__dirname, '..'));
const output = path.resolve(process.argv[2] || path.join(require('node:os').tmpdir(), 'cempai-wizard-evidence'));
const draftKey = 'cempa_studio_lite_wizard_v2';
const draft = {
  currentStep: 3, mode: 'custom_script', prompt: 'A fixture script with enough content for each step.',
  categoryId: 'educational_and_explanatory', presetId: 'educational', visualFormatId: 'minimalist_flat',
  durationSec: 60, aspectRatio: '16:9', resolution: '1080p', mediaMode: 'image_motion',
  subtitlesEnabled: true, subtitleStyle: 'educational_cyan', voice: 'fixture_voice',
  musicKey: 'none', narrationMode: 'continuous'
};

async function verifyInitialRegistration(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(8000);
  let registered = false;
  let otpRequests = 0;
  let verificationRequests = 0;
  const submissions = [];
  const account = { id: 'signup-fixture', name: 'New Creator', email: 'new@example.test', credits: 50, plan: 'free_trial' };
  const catalog = {
    plan: 'free_trial',
    defaults: { allowedDurationsSec: [30], durationSeconds: 30, allowedAspectRatios: ['9:16'], aspectRatio: '9:16',
      allowedResolutions: ['720p'], resolution: '720p' },
    visualFormats: {
      visualStyles: [{ key: 'minimalist_flat', label: 'Minimalist Fixture', availableForPlan: true }],
      mediaModes: [{ key: 'static_only', availableForPlan: true }, { key: 'motion_image', availableForPlan: false }]
    },
    voices: [{ key: 'en_voice_1', id: 'fixture-voice', voiceName: 'Registration Voice', language: 'en', availableForPlan: true }]
  };
  const readDraft = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.draft, draftKey);
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
    const json = (data, status = 200) => route.fulfill({ headers, status, json: data });
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
    if (url.pathname === '/api/auth/session') {
      return registered ? json({ user: account }) : json({ code: 'SESSION_REQUIRED' }, 401);
    }
    if (url.pathname === '/api/auth/send-verification') {
      otpRequests += 1;
      expect(request.postDataJSON().email).toBe(account.email);
      return json({ success: true });
    }
    if (url.pathname === '/api/auth/verify-and-register') {
      verificationRequests += 1;
      expect(request.postDataJSON().code).toBe('123456');
      registered = true;
      return json({ user: account }, 201);
    }
    if (url.pathname.endsWith('/catalog')) return json({ success: true, catalog });
    if (url.pathname === '/api/pipeline/generate-video-project') {
      expect(registered).toBe(true);
      submissions.push(request.postDataJSON());
      return json({ success: false, code: 'JOB_IN_PROGRESS' }, 409);
    }
    if (url.origin === origin) return route.continue();
    return route.abort();
  });
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.getByRole('textbox').first().fill('A new creator explains how seeds grow in spring.');
    await page.getByRole('button', { name: /Start Creating/i }).click();
    const next = page.getByRole('button', { name: 'Next', exact: true });
    await next.click();
    await page.getByRole('button', { name: /Minimalist Editorial/i }).click();
    await next.click();
    await page.getByRole('button', { name: /No Subtitles/i }).click();
    await next.click();
    await page.getByRole('button', { name: /Continuous \(No Hook/i }).click();
    await page.getByRole('button', { name: /No music/i }).click();
    await next.click();
    await expect(page.getByText('Registration Voice', { exact: true })).toBeVisible();
    const before = await readDraft();
    for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
    await page.getByRole('button', { name: 'Generate Video', exact: true }).click();
    const planDialog = page.getByRole('dialog', { name: 'Plans and account access' });
    await planDialog.getByRole('button', { name: 'Continue with account' }).click();
    const auth = page.getByRole('dialog', { name: 'Create account' });
    await auth.locator('input[type=email]').fill(account.email);
    for (const password of await auth.locator('input[type=password]').all()) await password.fill('fixture-password');
    await auth.getByRole('button', { name: 'Continue', exact: true }).click();
    const otp = auth.locator('input[inputmode=numeric]');
    for (let index = 0; index < 6; index++) await otp.nth(index).fill(String(index + 1));
    await auth.getByRole('button', { name: 'Verify & Continue' }).click();
    await expect(page.getByText('This job is still generating. Try again to check its status.')).toBeVisible();
    expect([otpRequests, verificationRequests, submissions.length]).toEqual([1, 1, 1]);
    const payload = submissions[0];
    expect(payload).toMatchObject({
      mode: before.mode, prompt: before.prompt, durationSec: before.durationSec, aspectRatio: before.aspectRatio,
      preset: before.presetId, visualStyle: before.visualFormatId, mediaMode: 'static_only',
      subtitlesEnabled: false, subtitleStyle: 'none', voice: before.voice,
      musicKey: 'none', narrationMode: before.narrationMode
    });
    expect(await readDraft()).toMatchObject(before);
    console.log('Verified initial registration and draft recovery');
  } finally {
    await page.close();
  }
}

async function verifyTranslations(browser, origin) {
  const viewports = { desktop: { width: 1440, height: 1000 }, mobile: { width: 390, height: 844 } };
  const selected = { ...draft, currentStep: 1, contentLanguage: 'en' };
  let reference;
  for (const [device, viewport] of Object.entries(viewports)) {
    for (const locale of ['en', 'es']) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(9000);
      const requests = [];
      const account = { id: 'locale-fixture', name: 'Fixture', email: 'fixture@example.test', credits: 50, plan: 'pro' };
      let responseMode = 'policy';
      let release;
      await page.addInitScript(({ key, selected }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ draft: selected }));
      }, { key: draftKey, selected });
      await page.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
          'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
        const json = (body, status = 200) => route.fulfill({ headers, status, json: body });
        if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        if (url.pathname === '/api/auth/session') return json({ user: account });
        if (url.pathname.endsWith('/catalog')) {
          expect(url.searchParams.get('language')).toBe('en');
          return json({ success: true, catalog: {
            plan: 'pro',
            presets: [{ key: 'educational', label: 'Educational', enabled: true, availableForPlan: true }],
            visualFormats: { visualStyles: [{ key: 'minimalist_flat', label: 'Minimalist Editorial', availableForPlan: true }] },
            voices: [{ key: 'fixture_voice', id: 'fixture-provider-voice', voiceName: 'Fixture Voice', language: 'en',
              profile: 'flexible_clear', availableForPlan: true }],
            music: { options: [{ id: 'no_music', key: 'no_music', mode: 'none', label: 'No music' }] }
          } });
        }
        if (url.pathname === '/api/pipeline/generate-video-project') {
          const payload = request.postDataJSON();
          requests.push(payload);
          if (responseMode === 'policy') return json({ code: 'PLAN_POLICY_VIOLATION', details: 'Internal fixture details' }, 403);
          if (responseMode === 'success') {
            await new Promise((resolve) => { release = resolve; });
            return json({ success: true, jobId: payload.jobId, videoUrl: '/videos/fixture.mp4', creditsRemaining: 20 });
          }
          return json({ code: 'JOB_IN_PROGRESS' }, 409);
        }
        if (url.pathname.startsWith('/api/videos/')) return json({ success: true, videos: [], credits: 20 });
        if (url.origin === origin) return route.continue();
        return route.abort();
      });
      const getDraft = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.draft, draftKey);
      const next = (language) => page.getByRole('button', { name: language === 'en' ? 'Next' : 'Siguiente', exact: true });
      const generate = (language) => page.getByRole('button', { name: language === 'en' ? 'Generate Video' : 'Generar Video', exact: true });
      const toggle = async (language) => {
        const toggleLabel = language === 'en' ? 'EN' : 'ES';
        if (device === 'mobile') {
          await page.getByRole('button', { name: /Toggle navigation menu|Abrir o cerrar menú de navegación/i }).click();
          await page.getByRole('menu').getByRole('button', { name: toggleLabel, exact: true }).click();
          if (await page.getByRole('menu').isVisible()) await page.getByRole('button', { name: /Toggle navigation menu|Abrir o cerrar menú de navegación/i }).click();
        } else {
          await page.getByRole('button', { name: toggleLabel, exact: true }).click();
        }
        await expect(page.locator('html')).toHaveAttribute('lang', language);
      };
      try {
        await page.goto(origin, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        if (locale === 'es') await toggle('es');
        await page.getByRole('textbox').first().fill(selected.prompt);
        await page.getByRole('button', { name: /Start Creating|Empezar a Crear/i }).click();
        await expect.poll(getDraft).toMatchObject(selected);
        const shots = path.join(output, device, locale);
        await mkdir(shots, { recursive: true });
        for (let step = 1; step <= 5; step++) {
          await expect.poll(async () => (await getDraft()).currentStep).toBe(step);
          if (step === 2) {
            await expect(page.getByRole('button', { name: locale === 'en' ? /Minimalist Editorial/i : /Editorial minimalista/i })).toBeVisible();
            await expect(page.getByText(locale === 'en' ? 'Clean, minimalist editorial illustration.'
              : 'Ilustración editorial limpia y minimalista.', { exact: true })).toBeVisible();
          }
          if (step === 3) await expect(page.getByRole('button', { name: locale === 'en' ? /Concept Cyan/i : /Concepto Cian/i })).toBeVisible();
          if (step === 4) await expect(page.getByText(locale === 'en' ? 'Clear' : 'Clara', { exact: true })).toBeVisible();
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: path.join(shots, 'step-' + step + '.png'), fullPage: true });
          const horizontalOverflow = await page.evaluate(() =>
            document.documentElement.scrollWidth - document.documentElement.clientWidth
          );
          expect(horizontalOverflow).toBeLessThanOrEqual(2);
          if (step < 5) await next(locale).click();
        }
        await expect(page.getByText(locale === 'en' ? 'No music' : 'Sin música', { exact: true })).toBeVisible();
        for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
        await generate(locale).click();
        const policyAlert = (language) => page.getByText(language === 'en'
          ? 'One or more selections are unavailable on your plan.'
          : 'Una o más selecciones no están disponibles en tu plan.');
        await expect(policyAlert(locale)).toBeVisible();
        await expect(page.getByText('Internal fixture details')).toHaveCount(0);
        const preserved = await getDraft();
        const otherLocale = locale === 'en' ? 'es' : 'en';
        await toggle(otherLocale);
        await expect(policyAlert(otherLocale)).toBeVisible();
        expect(await getDraft()).toEqual(preserved);
        responseMode = 'pending';
        await generate(otherLocale).click();
        await expect.poll(() => requests.length).toBe(2);
        await expect(page.getByText(otherLocale === 'en' ? 'This job is still generating. Try again to check its status.'
          : 'Este video se está generando. Reintenta para consultar su estado.')).toBeVisible();
        expect(requests[1]).toEqual(requests[0]);
        expect(requests[1]).toMatchObject({ language: 'en', voice: 'fixture_voice', durationSec: 60,
          subtitleStyle: 'educational_cyan', musicKey: 'none', narrationMode: 'continuous' });
        const { jobId, meta, ...comparable } = requests[1];
        if (reference) expect(comparable).toEqual(reference);
        else reference = comparable;

        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.locator('html')).toHaveAttribute('lang', otherLocale);
        expect(await getDraft()).toEqual(preserved);
        if (device === 'desktop' && locale === 'en') {
          await page.getByRole('textbox').first().fill(selected.prompt);
          await page.getByRole('button', { name: /Empezar a Crear/i }).click();
          for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
          responseMode = 'success';
          await generate(otherLocale).click();
          await expect.poll(() => typeof release).toBe('function');
          await expect(page.getByText(/Generando tu proyecto/i)).toBeVisible();
          release();
          await expect.poll(async () => (await getDraft())?.prompt).toBe('');
        }
        console.log('Verified locale switching:', device, locale);
      } finally {
        release?.();
        await page.close();
      }
    }
  }
}

async function run() {
  const { createServer } = await import(require.resolve('vite', { paths: [root] }));
  const vite = await createServer({
    root, envDir: false, configLoader: 'runner', cacheDir: path.join(output, '.vite'),
    server: { host: '127.0.0.1', port: 0 }
  });
  await vite.listen();
  const { en, es } = await vite.ssrLoadModule('/src/i18n/index.ts');
  function schema(value) {
    return value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, schema(value[key])]))
      : typeof value;
  }
  expect(schema(en)).toEqual(schema(es));
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await mkdir(output, { recursive: true });
    for (const [language, viewport] of [['en', { width: 1440, height: 1000 }], ['es', { width: 390, height: 844 }]]) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(8000);
      const sent = [];
      let result = 'insufficient';
      await page.addInitScript(({ language, draft, draftKey }) => {
        localStorage.setItem('cempai_lang', language);
        if (!localStorage.getItem(draftKey)) localStorage.setItem(draftKey, JSON.stringify({ draft }));
      }, { language, draft, draftKey });

      const readDraft = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.draft, draftKey);
      const account = { id: 'fixture', name: 'Fixture', email: 'fixture@example.test', credits: 50, plan: 'pro' };
      const catalog = {
        visualFormats: { visualStyles: [{ key: 'minimalist_flat', label: 'Minimalist', availableForPlan: true }] },
        voices: [{ key: 'fixture_voice', id: 'fixture-provider-voice', voiceName: 'Fixture Voice', language, availableForPlan: true }]
      };
      await page.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const headers = {
          'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
          'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type'
        };
        const json = (data, status = 200) => route.fulfill({ headers, status, json: data });
        if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        if (url.pathname === '/api/auth/session' || url.pathname === '/api/auth/login') return json({ user: account });
        if (url.pathname.endsWith('/catalog')) return json({ success: true, catalog });
        if (url.pathname.startsWith('/api/videos/')) return json({ success: true, videos: [], credits: 20 });
        if (url.pathname === '/api/pipeline/generate-video-project') {
          const payload = request.postDataJSON();
          sent.push(payload);
          if (result === 'expired') {
            result = 'lost';
            return json({ code: 'SESSION_REQUIRED' }, 401);
          }
          if (result === 'insufficient') return json({ code: 'INSUFFICIENT_GENERATION_CREDITS', remainingCredits: 20 }, 403);
          if (result === 'policy') return json({ code: 'PLAN_POLICY_VIOLATION' }, 403);
          if (result === 'lost') return route.abort();
          return json({ success: true, jobId: payload.jobId, videoUrl: '/videos/fixture.mp4', creditsRemaining: 20 });
        }
        if (url.origin === origin) return route.continue();
        return route.abort();
      });
      async function openWizard() {
        await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.getByRole('textbox').first().fill(draft.prompt);
        await page.getByRole('button', { name: /Start Creating|Empezar a Crear/i }).click();
        await expect(page.getByRole('heading', { level: 2, name: /Scene Visual Mode|Modo Visual de Escenas/i })).toBeVisible();
      }
      await openWizard();
      await expect.poll(readDraft).toMatchObject(draft);
      await page.screenshot({ path: path.join(output, language + '-step3.png'), fullPage: true });
      if (language === 'en') {
        const back = page.getByRole('button', { name: 'Back', exact: true });
        await back.click();
        await back.click();
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect.poll(async () => (await readDraft()).subtitleStyle).toBe('educational_cyan');
        await openWizard();
      }
      const next = page.getByRole('button', { name: /^(Next|Siguiente)$/ });
      await next.click();
      await next.click();
      const generate = page.getByRole('button', { name: /^(Generate Video|Generar Video)$/ });
      await expect(generate).toBeVisible();
      await expect(page.getByText(language === 'en' ? 'No music' : 'Sin música', { exact: true })).toBeVisible();
      await expect(page.getByText(language === 'en' ? 'Concept Cyan' : 'Concepto Cian', { exact: true })).toBeVisible();
      await expect(page.getByText('Fixture Voice', { exact: true })).toBeVisible();
      await page.screenshot({ path: path.join(output, language + '-step5.png'), fullPage: true });
      if (language === 'en') {
        const accept = async () => {
          for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
        };
        await accept();
        await generate.click();
        await expect.poll(() => sent.length).toBe(1);
        await expect.poll(async () => (await readDraft()).subtitleStyle).toBe('educational_cyan');
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('button', { name: /Cancel/i }).click();
        result = 'policy';
        await generate.click();
        await expect(page.getByText('One or more selections are unavailable on your plan.')).toBeVisible();
        result = 'expired';
        await generate.click();
        await expect(page.locator('input[type=email]')).toBeVisible();
        await page.locator('input[type=email]').fill(account.email);
        await page.locator('input[type=password]').fill('fixture');
        await page.getByRole('button', { name: /^(Sign In|Log In|Login)$/i }).last().click();
        await expect.poll(() => sent.length).toBe(4);
        const payload = sent[3];
        for (const attempt of sent) expect(attempt).toMatchObject({
          mode: 'custom_script', durationSec: 60, aspectRatio: '16:9', preset: 'educational',
          visualStyle: 'minimalist_flat', mediaMode: 'static_only', subtitleStyle: 'educational_cyan',
          voice: 'fixture_voice', musicKey: 'none', narrationMode: 'continuous'
        });
        expect(new Set(sent.map((item) => item.jobId)).size).toBe(1);
        await expect(generate).toBeVisible();
        result = 'success';
        await accept();
        await generate.click();
        await expect.poll(() => sent.length).toBe(5);
        expect(sent[4].jobId).toBe(payload.jobId);
        await expect.poll(async () => (await readDraft())?.prompt).toBe('');
      }
      await page.close();
      console.log('Verified Wizard fixture:', language, viewport.width);
    }
    await verifyInitialRegistration(browser, origin);
    await verifyTranslations(browser, origin);
  } finally {
    await browser.close();
    await vite.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
