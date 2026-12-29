const assert = require('node:assert/strict');
const { test } = require('node:test');

require('dotenv').config = () => ({});
for (const name of ['llmService', 'audioService', 'visualService', 'musicService']) {
  const filename = require.resolve('../services/' + name);
  require.cache[filename] = { id: filename, filename, loaded: true, exports: {} };
}
const { PLAN_POLICIES } = require('../config/globals');
const { buildJobSettings } = require('../config/params/buildJobSettings');
const { preparePipeline } = require('../services/pipelineService');

function payload(plan, language, mode, selection) {
  return {
    durationSec: 30, aspectRatio: '9:16', visualStyle: 'realistic', mediaMode: 'static_only', musicKey: 'none',
    meta: { jobId: 'job_mc041', userPlan: plan, product: 'studio_lite' },
    userInputs: { rawContent: language === 'en' ? 'Original narration.' : 'Narración original.', language, mode, preset: 'educational' },
    ...selection
  };
}

function problem(code) {
  return error => error.statusCode === 403 && error.code === 'PLAN_POLICY_VIOLATION' &&
    error.violations?.some(item => item.code === code);
}

function custom(hook = '', cta = '') {
  return { narrationMode: 'custom', customNarrationHook: hook, customOutroCta: cta };
}

test('the three narration modes apply to four plans, two languages and eligible input types', () => {
  for (const [plan, policy] of Object.entries(PLAN_POLICIES)) for (const language of ['en', 'es']) {
    const modes = policy.allowCustomScript ? ['idea', 'custom_script'] : ['idea'];
    const hook = language === 'en' ? 'Notice this.' : 'Observa esto.';
    const cta = language === 'en' ? 'Try it today.' : 'Pruébalo hoy.';
    for (const inputMode of modes) {
      const prepare = selection => preparePipeline(payload(plan, language, inputMode, selection));
      const automatic = prepare({ narrationMode: 'hook_and_cta' });
      assert.equal(automatic.jobSettings.narration.opening.source, 'system_generated');
      assert.equal(automatic.jobSettings.narration.closing.source, 'system_generated');
      const continuous = prepare({ narrationMode: 'continuous' });
      assert.equal(continuous.jobSettings.narration.opening.mode, 'none');
      assert.equal(continuous.jobSettings.narration.closing.mode, 'none');
      for (const [intro, outro] of [[hook, cta], [hook, ''], ['', cta], ['', '']]) {
        if (!policy.allowCustomNarrationHooks || (!intro && !outro)) {
          assert.throws(() => prepare(custom(intro, outro)), problem(policy.allowCustomNarrationHooks
            ? 'STUDIO_LITE_NARRATION_EMPTY' : 'STUDIO_LITE_NARRATION_NOT_ALLOWED'));
          continue;
        }
        const prepared = prepare(custom(intro, outro));
        assert.equal(prepared.jobSettings.narration.opening.mode, intro ? 'custom' : 'none');
        assert.equal(prepared.jobSettings.narration.closing.mode, outro ? 'custom' : 'none');
        assert.equal(prepared.jobSettings.narration.opening.text, intro || null);
        assert.equal(prepared.jobSettings.narration.closing.text, outro || null);
        assert.equal(prepared.currentPayload.userInputs.mode, inputMode);
        assert.equal(prepared.currentPayload.userInputs.narrationMode, 'custom');
      }
    }
  }
});

test('historical aliases work and contradictory or malformed input fails explicitly', () => {
  const prepare = selection => preparePipeline(payload('pro', 'en', 'idea', selection));
  assert.equal(prepare({ narrationMode: 'no_hook_cta' }).jobSettings.narration.opening.mode, 'none');
  assert.equal(prepare({ narrationMode: 'user_provided', hook: 'Legacy text' }).jobSettings.narration.opening.text, 'Legacy text');
  assert.equal(prepare({ openingMode: 'narration' }).jobSettings.narration.opening.mode, 'narration');
  assert.throws(() => prepare({ narrationMode: 'other' }), problem('STUDIO_LITE_NARRATION_INVALID'));
  assert.throws(() => prepare(custom(['wrong type'])), problem('STUDIO_LITE_NARRATION_INVALID'));
  for (const selection of [
    { narrationMode: 'continuous', videoConfig: { narrationMode: 'hook_and_cta' } },
    { narrationMode: 'continuous', hook: 'A conflicting line' },
    { ...custom('Explicit line'), openingMode: 'none' },
    { ...custom('Explicit line'), closingMode: 'auto' },
    { ...custom('Explicit line'), hook: 'Conflicting alias' },
  ]) assert.throws(() => prepare(selection), problem('STUDIO_LITE_NARRATION_CONFLICT'));
  const { settings } = buildJobSettings(payload('pro', 'en', 'idea', {
    openingMode: 'none', closingMode: 'social_cta'
  }), PLAN_POLICIES.pro, { product: 'memories' });
  assert.equal(settings.narration.opening.mode, 'none');
  assert.equal(settings.narration.closing.mode, 'social_cta');
});

test('existing character and duration limits are enforced before any provider dispatch', () => {
  for (const [plan, policy] of Object.entries(PLAN_POLICIES)) {
    const prepare = selection => preparePipeline(payload(plan, 'en', 'idea', selection));
    assert.throws(() => prepare({ durationSec: 45 }), problem('PLAN_DURATION_NOT_ALLOWED'));
    assert.throws(() => prepare({ durationSec: [30] }), problem('PLAN_DURATION_NOT_ALLOWED'));
    assert.throws(() => prepare({ videoConfig: { durationSeconds: 60 } }), problem('PLAN_DURATION_NOT_ALLOWED'));
    if (!policy.allowCustomNarrationHooks) continue;
    const hook = 'x'.repeat(policy.maxCustomHookLength);
    const cta = 'y'.repeat(policy.maxCustomOutroLength);
    const max = prepare({ ...custom(hook, cta), durationSec: 60 });
    assert.equal(max.targetDurationSeconds, 60);
    assert.equal(max.jobSettings.narration.opening.text, hook);
    assert.equal(max.jobSettings.narration.closing.text, cta);
    assert.throws(() => prepare(custom(hook + 'x', cta)), problem('PLAN_CUSTOM_HOOK_TOO_LONG'));
    assert.throws(() => prepare(custom(hook, cta + 'y')), problem('PLAN_CUSTOM_OUTRO_TOO_LONG'));
  }
});

test('both generation entry points use authenticated plan admission and the alternate dry run shares that guard', async t => {
  const credits = require('../services/generationCredits');
  let admitted = 0;
  t.mock.method(credits, 'generateWithCredits', async (_req, request) => {
    const result = preparePipeline(request);
    admitted++;
    return { result: { resolvedParams: result.resolvedParams }, creditsRemaining: 0 };
  });
  const route = (router, path) => router.stack.find(layer => layer.route?.path === path).route.stack.at(-1).handle;
  const studio = route(require('../routes/studioLite.routes'), '/generate-video');
  const pipeline = route(require('../routes/pipeline.routes'), '/generate-video-project');

  async function send(handle, body, plan) {
    const res = { status(code) { this.code = code; return this; }, json(result) { this.body = result; return this; } };
    await handle({ body: { jobId: 'job_mc041', ...body }, identity: { id: 'fixture', email: 'fixture@example.invalid', plan } }, res);
    return res;
  }

  for (const handle of [studio, pipeline]) {
    const positives = payload('pro', 'es', 'idea', custom('', 'Sigue el camino.'));
    assert.equal((await send(handle, positives, 'pro')).code, 200);
    assert.equal((await send(handle, positives, 'free_trial')).code, 403);
    assert.equal((await send(handle, payload('pro', 'es', 'idea', custom()), 'pro')).code, 403);
    const conflicting = { ...positives, settings: { narration: { closing: { text: 'Otro texto.' } } } };
    assert.equal((await send(handle, conflicting, 'pro')).code, 403);
  }
  assert.equal(admitted, 2);
  const badDuration = { ...payload('pro', 'es', 'idea', custom('Hola.')), dryRun: true, durationSec: 45 };
  assert.equal((await send(studio, badDuration, 'pro')).code, 403);
  const dryRun = { ...payload('pro', 'es', 'idea', custom('Hola.')), dryRun: true };
  const result = await send(studio, dryRun, 'pro');
  assert.equal(result.code, 200);
  assert.equal(result.body.dryRun, true);
  assert.equal(admitted, 2);
});
