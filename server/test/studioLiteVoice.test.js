const assert = require('node:assert/strict');
const { test } = require('node:test');

require('dotenv').config = () => ({});
for (const name of ['llmService', 'visualService', 'musicService']) {
  const filename = require.resolve('../services/' + name);
  require.cache[filename] = { id: filename, filename, loaded: true, exports: {} };
}

const { VOICE_CATALOG, PLAN_POLICIES, getStudioLiteVoices } = require('../config/globals');
const { preparePipeline } = require('../services/pipelineService');
const { generateAllScenesAudio } = require('../services/audioService');
const { validateJobAgainstPlanPolicy } = require('../config/params/validateJobAgainstPlanPolicy');
const credits = require('../services/generationCredits');
const studioRoutes = require('../routes/studioLite.routes');

function input({ plan = 'pro', language = 'en', voice, mode = 'idea' } = {}) {
  return {
    durationSec: 30, aspectRatio: '9:16', visualStyle: 'realistic', mediaMode: 'static_only',
    musicKey: 'none',
    ...(language === undefined ? {} : { language }),
    ...(voice === undefined ? {} : { voice }),
    product: 'studio_lite',
    meta: { jobId: 'job_mc037', userPlan: plan, product: 'studio_lite' },
    userInputs: { rawContent: 'El 50% de la costa cambió.', mode, preset: 'educational' }
  };
}

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; }
  };
}

test('Studio Lite retains all sixteen catalog identities and exact eligibility across four plans', () => {
  const catalogHandler = studioRoutes.stack.find(layer => layer.route?.path === '/catalog').route.stack[0].handle;
  const keys = new Set();
  const ids = new Set();
  for (const plan of Object.keys(PLAN_POLICIES)) {
    for (const language of ['en', 'es']) {
      const res = response();
      catalogHandler({ query: { plan, language } }, res);
      assert.equal(res.statusCode, 200);
      const voices = res.body.catalog.voices;
      assert.equal(voices.length, 8);
      assert.equal(voices.filter(voice => voice.availableForPlan).length, plan === 'free_trial' ? 3 : 8);
      for (const voice of voices) {
        keys.add(voice.key);
        ids.add(voice.id);
        assert.equal(voice.language, language);
        assert.equal(voice.id, VOICE_CATALOG[voice.key].id);
        const attempt = () => preparePipeline(input({ plan, language, voice: voice.key }));
        if (voice.availableForPlan) {
          assert.equal(attempt().canonicalContext.voice.key, voice.key);
          assert.equal(attempt().jobSettings.voiceId, voice.id);
        } else {
          assert.throws(attempt, { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 });
        }
      }
    }
  }
  assert.equal(keys.size, 16);
  assert.equal(ids.size, 16);
});

test('canonical key and legacy provider ID agree, and explicit contradictory or invalid data fails closed', () => {
  const spanish = VOICE_CATALOG.es_voice_2;
  const legacy = input({ language: 'es-MX', voice: spanish.id });
  legacy.voiceConfig = { key: 'es_voice_2', voiceKey: 'es_voice_2', voiceId: spanish.id, language: 'es' };
  assert.equal(preparePipeline(legacy).canonicalContext.voice.id, spanish.id);
  const withoutLanguage = input({ voice: spanish.id });
  delete withoutLanguage.language;
  assert.equal(preparePipeline(withoutLanguage).jobSettings.language, 'es');
  const withoutVoice = input({ language: 'es' });
  assert.equal(preparePipeline(withoutVoice).jobSettings.voiceId, getStudioLiteVoices('es', 'pro')[0].id);
  for (const body of [
    input({ language: 'en', voice: 'es_voice_2' }),
    input({ language: 'fr', voice: 'en_voice_2' }),
    input({ voice: 'David' }), input({ voice: '' }), input({ voice: ['en_voice_2'] }),
    { ...input({ voice: 'en_voice_2' }), voiceConfig: { id: VOICE_CATALOG.en_voice_2.id, voiceId: VOICE_CATALOG.en_voice_3.id } },
    { ...input({ voice: 'en_voice_2' }), settings: { language: 'es' } },
  ]) {
    assert.throws(() => preparePipeline(body), { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 });
    const result = validateJobAgainstPlanPolicy(body, { planKey: 'pro', product: 'studio_lite' });
    assert.ok(result.errors.some(error => ['voiceKey', 'language'].includes(error.field)));
  }
});

test('both Studio Lite entry paths apply the authenticated plan before voice is admitted', async (t) => {
  const actual = credits.generateWithCredits;
  t.mock.method(credits, 'generateWithCredits', async (_req, masterPayload) => {
    const result = preparePipeline(masterPayload);
    return { result: { resolvedParams: result.currentPayload.resolvedParams }, creditsRemaining: 0 };
  });
  assert.notEqual(actual, credits.generateWithCredits);
  const pipeline = require('../routes/pipeline.routes');
  const handlers = [
    studioRoutes.stack.find(layer => layer.route?.path === '/generate-video').route.stack.at(-1).handle,
    pipeline.stack.find(layer => layer.route?.path === '/generate-video-project').route.stack.at(-1).handle
  ];
  for (const handle of handlers) {
    const body = { ...input({ plan: 'pro', voice: 'en_voice_7' }), dryRun: true };
    const res = response();
    await handle({ body, identity: { id: 'fixture-user', plan: 'free_trial' } }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.code, 'PLAN_POLICY_VIOLATION');
  }
});

test('the selected voice and literal Custom Script reach the existing TTS boundary without substitution', async (t) => {
  const originalKey = process.env.ELEVENLABS_API_KEY;
  process.env.ELEVENLABS_API_KEY = 'fixture-only';
  t.after(() => {
    if (originalKey === undefined) delete process.env.ELEVENLABS_API_KEY;
    else process.env.ELEVENLABS_API_KEY = originalKey;
  });
  const prepared = preparePipeline(input({ language: 'es', voice: 'es_voice_7', mode: 'custom_script' }));
  const payload = prepared.currentPayload;
  const literal = 'El 50% & la costa cambió.';
  payload.llmDirective = { voiceConfig: { voiceId: VOICE_CATALOG.en_voice_2.id }, structuredScript: { scenes: [{
    sceneNumber: 1, role: 'body', spokenText: literal, voiceoverText: literal, durationSeconds: 3
  }] } };
  payload.resolvedParams.voiceAndScript = {
    ...payload.resolvedParams.voiceAndScript, voice: VOICE_CATALOG.en_voice_2
  };
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.origin, 'https://api.elevenlabs.io');
    paths.push(endpoint.pathname);
    if (endpoint.pathname === '/v1/speech-to-text') return { ok: true, json: async () => ({ words: [] }) };
    assert.equal(endpoint.pathname, '/v1/text-to-speech/' + VOICE_CATALOG.es_voice_7.id + '/with-timestamps');
    assert.equal(JSON.parse(options.body).text, literal);
    return { ok: true, json: async () => ({ audio_base64: Buffer.from('fixture').toString('base64') }) };
  });
  const result = await generateAllScenesAudio(payload);
  assert.equal(result.voice.voiceId, VOICE_CATALOG.es_voice_7.id);
  assert.equal(result.voice.voiceKey, 'es_voice_7');
  assert.equal(paths.length, 2);
});
