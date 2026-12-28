const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

require('dotenv').config = () => ({});

const dispatched = [];
const ffmpeg = Object.assign(() => {
  const job = { inputs: [] };
  dispatched.push(job);
  return {
    input(file) { job.inputs.push(file); return this; },
    inputOptions(options) { job.inputOptions = options; return this; },
    complexFilter(filter) { job.filter = filter; return this; },
    outputOptions(options) { job.options = options; return this; },
    save(file) { job.output = file; return this; },
    on(event, callback) { if (event === 'end') queueMicrotask(callback); return this; }
  };
}, { setFfmpegPath() {}, setFfprobePath() {}, ffprobe(_file, done) { done(null, { format: { duration: 30 } }); } });
const ffmpegId = require.resolve('fluent-ffmpeg');
require.cache[ffmpegId] = { id: ffmpegId, filename: ffmpegId, loaded: true, exports: ffmpeg };

const presets = Object.values(require('../config/studioLiteNarrativePresets.json')).flat();
const { PLAN_POLICIES } = require('../config/globals');
const { MUSIC_CATALOG, getStudioLiteMusicOptions, resolveStudioLiteMusicSelection,
  recommendStudioLiteTrack } = require('../utils/musicCatalog');
const { applyBackgroundMusic } = require('../services/musicService');
const { preparePipeline } = require('../services/pipelineService');
const routes = require('../routes/studioLite.routes');
const catalog = routes.stack.find(layer => layer.route?.path === '/catalog').route.stack[0].handle;
const generation = routes.stack.find(layer => layer.route?.path === '/generate-video').route.stack.at(-1).handle;

function libraryFixture(t, missing = () => false) {
  const stat = fs.statSync;
  const root = path.resolve(__dirname, '../public/music') + path.sep;
  t.mock.method(fs, 'statSync', (file, options) => {
    if (String(file).startsWith(root)) {
      return missing(path.relative(root, file)) ? undefined : { isFile: () => true, size: 512 };
    }
    return stat(file, options);
  });
}

function response() {
  return { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}

function generationBody(music = {}) {
  return {
    ...music,
    durationSec: 30, aspectRatio: '9:16', visualStyle: 'realistic', mediaMode: 'static_only',
    meta: { jobId: 'job_music_fixture', userPlan: 'pro', product: 'studio_lite' },
    userInputs: { rawContent: 'Original narration', mode: 'idea', preset: 'educational', language: 'en' }
  };
}

test('catalog and manual admission agree for 14 presets, four plans and two locales', t => {
  libraryFixture(t);
  assert.equal(presets.length, 14);
  for (const preset of presets) for (const plan of Object.keys(PLAN_POLICIES)) for (const language of ['en', 'es']) {
    const res = response();
    catalog({ query: { preset, plan, language } }, res);
    assert.equal(res.code, 200);
    const options = res.body.catalog.music.options;
    assert.equal(res.body.catalog.music.preset, preset);
    assert.equal(options[0].mode, 'auto_mix');
    assert.equal(options.at(-1).mode, 'none');
    const tracks = options.filter(option => option.mode === 'track');
    const limit = plan === 'free_trial' ? 3 : 6;
    assert.equal(res.body.catalog.music.manualLimit, limit);
    assert.equal(tracks.length, limit);
    assert.equal(new Set(tracks.map(track => MUSIC_CATALOG[track.id].fileName)).size, limit);
    for (const track of tracks) {
      assert.equal(track.previewUrl, `/audio/music/${MUSIC_CATALOG[track.id].fileName}`);
      assert.equal(resolveStudioLiteMusicSelection({ musicKey: track.id }, preset, plan).trackKey, track.id);
    }
  }
});

test('admission honors historical aliases and rejects conflicting, unknown or plan-ineligible manual choices', async t => {
  libraryFixture(t);
  for (const key of ['auto_preset', 'auto_mix']) {
    assert.equal(resolveStudioLiteMusicSelection({ musicKey: key }, 'educational', 'pro').mode, 'auto_mix');
  }
  for (const key of ['no_music', 'none']) {
    assert.equal(resolveStudioLiteMusicSelection({ musicKey: key }, 'educational', 'pro').enabled, false);
  }
  const selection = { musicKey: 'educational_05', musicConfig: { track: 'educational_05' },
    music: { enabled: true, mode: 'track', trackKey: 'educational_05' } };
  assert.equal(preparePipeline(generationBody(selection)).jobSettings.music.trackKey, 'educational_05');
  const res = response();
  await generation({ body: { ...generationBody(selection), dryRun: true, plan: 'pro' },
    identity: { id: 'fixture', email: 'fixture@example.invalid', plan: 'free_trial' } }, res);
  assert.equal(res.code, 403);
  assert.equal(res.body.code, 'STUDIO_LITE_MUSIC_UNAVAILABLE');
  assert.throws(() => preparePipeline(generationBody({ musicKey: 'unknown_01' })),
    { code: 'STUDIO_LITE_MUSIC_UNAVAILABLE' });
  assert.throws(() => preparePipeline(generationBody({ ...selection, musicKey: 'none' })),
    { code: 'STUDIO_LITE_MUSIC_INVALID' });
});

test('missing physical tracks are omitted from catalog and fail closed before selection or mixing', async t => {
  libraryFixture(t, file => file !== 'educational/track_02.mp3');
  const catalog = getStudioLiteMusicOptions('educational', 'pro');
  assert.deepEqual(catalog.options.filter(option => option.mode === 'track').map(option => option.id), ['educational_02']);
  assert.equal(catalog.manualLimit, 6);
  assert.throws(() => preparePipeline(generationBody({ musicKey: 'educational_01' })),
    { code: 'STUDIO_LITE_MUSIC_UNAVAILABLE' });
  const payload = preparePipeline(generationBody({ musicKey: 'educational_02' })).currentPayload;
  fs.statSync.mock.mockImplementation(() => undefined);
  const count = dispatched.length;
  assert.throws(() => preparePipeline(generationBody({ musicKey: 'auto_mix' })),
    { code: 'STUDIO_LITE_MUSIC_UNAVAILABLE' });
  await assert.rejects(applyBackgroundMusic(payload), { code: 'STUDIO_LITE_MUSIC_UNAVAILABLE' });
  assert.equal(dispatched.length, count);
});

test('recommendation changes with narrative context and intensity without random rotation', t => {
  libraryFixture(t);
  const fixture = (text, intent, energyShift) => ({ script: { scenes: [{ voiceoverText: text,
    voiceDirection: { intent, energyShift } }] } });
  const warm = fixture('Una historia cálida.', 'warm_storytelling', 'slight_down');
  const technical = fixture('Un análisis de ciencia.', 'modern_science_analytical', 'slight_up');
  const first = recommendStudioLiteTrack('educational', warm);
  const second = recommendStudioLiteTrack('educational', technical);
  assert.ok(first.moods.includes('warm'));
  assert.ok(second.moods.includes('modern'));
  assert.notEqual(first.key, second.key);
  assert.equal(recommendStudioLiteTrack('educational', technical).key, second.key);
});

test('exact manual track reaches FFmpeg with narration, ducking, volume, fades and duration controls', async t => {
  libraryFixture(t);
  const original = fs.existsSync;
  t.mock.method(fs, 'existsSync', file => String(file).endsWith('/videos/fixture.mp4') || original(file));
  const payload = preparePipeline(generationBody({ musicKey: 'educational_02',
    musicConfig: { volume: 0.23, fadeInSeconds: 0.7, fadeOutSeconds: 1.8 } })).currentPayload;
  const deferred = await applyBackgroundMusic(payload);
  assert.equal(deferred.trackKey, 'educational_02');
  assert.equal(dispatched.length, 0);
  const result = await applyBackgroundMusic({ ...deferred.payload, video: { videoUrl: '/videos/fixture.mp4' } });
  assert.equal(result.trackKey, deferred.trackKey);
  assert.equal(result.musicApplied, true);
  const [job] = dispatched;
  assert.match(job.inputs[0], /videos\/fixture\.mp4$/);
  assert.match(job.inputs[1], /music\/educational\/track_02\.mp3$/);
  assert.deepEqual(job.inputOptions, ['-stream_loop -1']);
  assert.match(job.filter, /atrim=0:30.*volume=0\.23.*afade=t=in:st=0:d=0\.7.*afade=t=out:st=28\.2:d=1\.8/);
  assert.match(job.filter, /\[0:a\]asplit=2.*sidechaincompress.*\[voice_main\]\[bg_ducked\]amix/);
});

test('No Music returns the original narration and video without selecting or dispatching a mix', async () => {
  const payload = preparePipeline(generationBody({ musicKey: 'none' })).currentPayload;
  const narration = { scenes: [{ voiceoverText: 'Original narration' }] };
  const count = dispatched.length;
  const result = await applyBackgroundMusic({ ...payload, llmDirective: { structuredScript: narration },
    video: { videoUrl: '/videos/fixture.mp4' } });
  assert.equal(result.videoUrl, '/videos/fixture.mp4');
  assert.equal(result.musicApplied, false);
  assert.equal(result.payload.llmDirective.structuredScript, narration);
  assert.equal(result.payload.music.deferredUntilRender, false);
  assert.equal(dispatched.length, count);
});
