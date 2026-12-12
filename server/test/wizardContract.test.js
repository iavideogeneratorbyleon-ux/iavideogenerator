const assert = require('node:assert/strict');
const { test } = require('node:test');

require('dotenv').config = () => ({});
for (const name of ['llmService', 'audioService', 'visualService', 'musicService']) {
  const filename = require.resolve(`../services/${name}`);
  require.cache[filename] = { id: filename, filename, loaded: true, exports: {} };
}

const { preparePipeline } = require('../services/pipelineService');
const { resolveRenderConfig } = require('../services/renderService');
const { resolveMotionType } = require('../utils/cameraMotion');
const { groups, styles } = require('../config/studioLiteSubtitles.json');
const { VOICE_CATALOG } = require('../config/globals');

function payload({ plan = 'pro', mode = 'custom_script', duration = 90,
  ratio = '16:9', preset = 'educational', style = 'minimalist_flat',
  scene = 'motion_image', captions = 'educational_cyan',
  enabled = true, voice = 'en_voice_1', track = 'fixture_track' } = {}) {
  return {
    durationSec: duration,
    aspectRatio: ratio,
    visualStyle: style,
    mediaMode: scene,
    meta: { jobId: 'job_contract', userPlan: plan, product: 'studio_lite' },
    userInputs: { rawContent: 'Fixture script', mode, preset, visualStyle: style, language: 'en' },
    videoConfig: { aspectRatio: ratio, resolution: plan === 'free_trial' ? '720p' : '1080p', mediaMode: scene },
    settings: { subtitles: { enabled, styleKey: captions }, music: { enabled: Boolean(track), trackKey: track } },
    voiceConfig: { voiceKey: voice, voiceId: VOICE_CATALOG[voice].id, language: 'en' },
    narrationMode: 'custom', customNarrationHook: 'Fixture hook', customOutroCta: 'Fixture CTA'
  };
}

test('each of the 48 IDs survives preflight and renders with the catalog styling', () => {
  assert.equal(Object.keys(styles).length, 48);
  for (const [preset, ids] of Object.entries(groups)) {
    for (const id of ids) {
      const prepared = preparePipeline(payload({ preset, captions: id }));
      assert.equal(prepared.jobSettings.subtitles.styleKey, id);
      const render = resolveRenderConfig(prepared.currentPayload);
      assert.equal(render.subtitles.styleKey, id);
      assert.equal(render.subtitles.resolvedParams.style.fontFamily, styles[id].fontFamily);
      assert.deepEqual(render.subtitles.resolvedParams.style.rgba, styles[id].rgba);
    }
  }
});

test('auto follows the preset and legacy false and none disable captions', () => {
  const auto = preparePipeline(payload({ captions: 'auto' }));
  assert.equal(resolveRenderConfig(auto.currentPayload).subtitles.styleKey, groups.educational[0]);
  for (const input of [payload({ captions: 'none' }), payload({ enabled: false })]) {
    assert.equal(resolveRenderConfig(preparePipeline(input).currentPayload).subtitles.enabled, false);
  }
  const legacy = payload();
  delete legacy.settings.subtitles;
  legacy.videoConfig.subtitles = false;
  assert.equal(resolveRenderConfig(preparePipeline(legacy).currentPayload).subtitles.enabled, false);
});

test('the ten Wizard selections reach Engine settings and render configuration', () => {
  const { currentPayload, jobSettings } = preparePipeline(payload());
  assert.equal(currentPayload.userInputs.mode, 'custom_script');
  assert.equal(currentPayload.userInputs.rawContent, 'Fixture script');
  assert.equal(jobSettings.durationSeconds, 90);
  assert.equal(jobSettings.aspectRatio, '16:9');
  assert.equal(jobSettings.presetKey, 'educational');
  assert.equal(jobSettings.visualStyle, 'minimalist_flat');
  assert.equal(jobSettings.mediaMode, 'motion_image');
  assert.equal(jobSettings.subtitles.styleKey, 'educational_cyan');
  assert.equal(jobSettings.voiceId, VOICE_CATALOG.en_voice_1.id);
  assert.equal(jobSettings.music.trackKey, 'fixture_track');
  assert.equal(jobSettings.narration.opening.text, 'Fixture hook');
  assert.equal(jobSettings.narration.closing.text, 'Fixture CTA');
  assert.equal(resolveRenderConfig(currentPayload).aspectRatio, '16:9');
  const idea = preparePipeline(payload({ plan: 'free_trial', mode: 'idea', duration: 30,
    ratio: '9:16', scene: 'static_only', captions: 'auto', track: null }));
  assert.equal(idea.currentPayload.userInputs.mode, 'idea');
  assert.equal(idea.jobSettings.music.enabled, false);
});

test('plan rejects an incompatible duration and custom script with HTTP 403', () => {
  for (const input of [
    payload({ plan: 'free_trial', mode:'idea', duration: 90, ratio: '9:16', scene: 'static_only' }),
    payload({ plan: 'free_trial', duration: 30, ratio: '9:16', scene: 'static_only' })
  ]) {
    assert.throws(() => preparePipeline(input), { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 });
  }
});

test('camera motion stays local and paid clips are unavailable on all plans', () => {
  assert.equal(resolveMotionType('educational'), 'explainer_pull');
  assert.equal(resolveMotionType('cinematic'), 'smooth_drift');
  for (const plan of ['free_trial', 'pay_per_video', 'pro', 'unlimited']) {
    const fixture = { plan, mode: 'idea', duration: 30, ratio: '9:16', captions: 'auto' };
    const stills = preparePipeline(payload({ ...fixture, scene: 'static_only' }));
    assert.equal(resolveRenderConfig(stills.currentPayload).mediaMode.applyCameraZoomInRender, true);
    const clips = () => preparePipeline(payload({ ...fixture, scene: 'short_video_clips' }));
    assert.throws(clips, { code: 'MEDIA_MODE_UNAVAILABLE', statusCode: 409 });
    const legacy = payload({ ...fixture, scene: 'static_only' });
    legacy.mediaGeneration = { useShortVideoClipsService: true };
    assert.throws(() => preparePipeline(legacy), { code: 'MEDIA_MODE_UNAVAILABLE' });
    const motion = () => preparePipeline(payload({ ...fixture, scene: 'motion_image' }));
    if (plan === 'free_trial') assert.throws(motion, { code: 'PLAN_POLICY_VIOLATION' });
    else assert.equal(motion().jobSettings.mediaMode, 'motion_image');
  }
});
