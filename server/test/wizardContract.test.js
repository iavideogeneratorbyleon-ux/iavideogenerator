const assert = require('node:assert/strict');
const { test } = require('node:test');

require('dotenv').config = () => ({});
for (const name of ['llmService', 'audioService', 'visualService', 'musicService']) {
  const filename = require.resolve(`../services/${name}`);
  require.cache[filename] = { id: filename, filename, loaded: true, exports: {} };
}

const { preparePipeline, resolveParametersSafe } = require('../services/pipelineService');
const { resolveRenderConfig } = require('../services/renderService');
const { resolveMotionType } = require('../utils/cameraMotion');
const { groups, styles } = require('../config/studioLiteSubtitles.json');
const { VISUAL_STYLES, VOICE_CATALOG } = require('../config/globals');
const narrativeFamilies = require('../config/studioLiteNarrativePresets.json');
const { validateJobAgainstPlanPolicy } = require('../config/params/validateJobAgainstPlanPolicy');
const catalogRoute = require('../routes/studioLite.routes').stack.find(layer => layer.route?.path === '/catalog').route;

function payload({ plan = 'pro', mode = 'custom_script', duration = 90,
  ratio = '16:9', preset = 'educational', style = 'minimalist_flat',
  scene = 'motion_image', captions = 'educational_cyan',
  enabled = true, voice = 'en_voice_1', track = null } = {}) {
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
    ...(plan === 'free_trial' ? { narrationMode: 'continuous' } : {
      narrationMode: 'custom', customNarrationHook: 'Fixture hook', customOutroCta: 'Fixture CTA'
    })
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
  const { currentPayload, jobSettings } = preparePipeline(payload({
    preset: 'how_to_tutorials', captions: 'auto', track: 'how_to_tutorials_01'
  }));
  assert.equal(currentPayload.userInputs.mode, 'custom_script');
  assert.equal(currentPayload.userInputs.rawContent, 'Fixture script');
  assert.equal(jobSettings.durationSeconds, 90);
  assert.equal(jobSettings.aspectRatio, '16:9');
  assert.equal(jobSettings.presetKey, 'how_to_tutorials');
  assert.equal(jobSettings.visualStyle, 'minimalist_flat');
  assert.equal(jobSettings.mediaMode, 'motion_image');
  assert.equal(jobSettings.subtitles.styleKey, 'auto');
  assert.equal(jobSettings.voiceId, VOICE_CATALOG.en_voice_1.id);
  assert.equal(jobSettings.music.trackKey, 'how_to_tutorials_01');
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


test('Scene Visual Mode catalog separates plan eligibility from operational availability', () => {
  for (const plan of ['free_trial', 'pay_per_video', 'pro', 'unlimited']) {
    for (const language of ['en', 'es']) {
      let catalog;
      catalogRoute.stack[0].handle({ query: { plan, language } }, {
        status(code) { assert.equal(code, 200); return this; },
        json(body) { catalog = body.catalog; }
      });
      assert.deepEqual(catalog.visualFormats.mediaModes.map((mode) => [
        mode.key, mode.availableForPlan, mode.operationallyAvailable
      ]), [
        ['static_only', true, true],
        ['motion_image', plan !== 'free_trial', true],
        ['mixed', plan !== 'free_trial', true],
        ['short_video_clips', plan !== 'free_trial', false]
      ]);
    }
  }
});

test('Scene Visual Mode preserves canonical and legacy choices without default substitution', () => {
  const planDenied = { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 };
  const unavailable = { code: 'MEDIA_MODE_UNAVAILABLE', statusCode: 409 };
  for (const plan of ['free_trial', 'pay_per_video', 'pro', 'unlimited']) {
    const fixture = { plan, mode: 'idea', duration: 30, ratio: '9:16', captions: 'auto' };
    for (const [alias, canonical] of [
      ['static_only', 'static_only'], ['image_motion', 'static_only'], ['stock', 'static_only'],
      ['motion', 'motion_image'], ['hybrid_stills_motion', 'mixed'], ['mixed', 'mixed']
    ]) {
      const input = payload({ ...fixture, scene: alias });
      if (plan === 'free_trial' && canonical !== 'static_only') {
        assert.throws(() => preparePipeline(input), planDenied);
      } else {
        const prepared = preparePipeline(input);
        assert.equal(prepared.jobSettings.mediaMode, canonical);
        assert.equal(prepared.currentPayload.videoConfig.mediaMode, canonical);
        assert.equal(prepared.currentPayload.resolvedParams.visualFormat.mediaMode.key, canonical);
        assert.equal(resolveRenderConfig(prepared.currentPayload).mediaMode.key, canonical);
        assert.equal(prepared.currentPayload.videoConfig.includeNativeAudio, false);
      }
    }
    for (const alias of ['short_video_clips', 'video_clip', 'clips', 'video-clips-only']) {
      const input = payload({ ...fixture, scene: 'static_only' });
      input.settings.mediaMode = alias;
      assert.throws(() => preparePipeline(input), unavailable);
      assert.throws(() => resolveParametersSafe(input), unavailable);
    }
    const badNested = payload({ ...fixture, scene: 'static_only' });
    badNested.videoConfig.mediaGeneration = { useShortVideoClipsService: true };
    assert.throws(() => preparePipeline(badNested), unavailable);
    const conflict = payload({ ...fixture, scene: 'static_only' });
    conflict.userInputs.mediaMode = 'mixed';
    assert.throws(() => preparePipeline(conflict), planDenied);
    for (const invalid of ['', 'typo', 0, {}]) {
      const input = payload({ ...fixture, scene: invalid });
      assert.throws(() => preparePipeline(input), planDenied);
      assert.throws(() => resolveParametersSafe(input), planDenied);
    }
  }
});

const expectedVisualFamilies = {
  photography_and_cinematography: ['realistic', 'cinematic_film', 'retro_vintage'],
  animation_and_3d: ['3d_animation', '3d_cinematic', '3d_render', 'isometric_3d'],
  animation_and_illustration_2d: ['anime', 'manga', 'comic_book', 'cartoon_2d'],
  graphic_design_and_artistic_illustration: [
    'minimalist_flat', 'motion_infographic', 'editorial_conceptual',
    'watercolor_painting', 'surreal_editorial'
  ]
};
const trialFormats = new Set(['realistic', 'cartoon_2d', 'minimalist_flat']);
const expectedVisualStyles = Object.values(expectedVisualFamilies).flat();
const formatDenied = { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 };

function formatPayload(plan, preset, style) {
  return payload({
    plan, preset, style, mode: 'idea', duration: 30, ratio: '9:16',
    scene: 'static_only', captions: 'auto'
  });
}

test('Studio Lite catalogs exactly 16 formats in four ordered families for every plan and locale', () => {
  const approvedLabels = {
    en: {
      comic_book: 'Comic Book',
      minimalist_flat: 'Minimalist & Flat Design',
      '3d_cinematic': 'Cinematic 3D (CGI)'
    },
    es: {
      comic_book: 'Cómic',
      minimalist_flat: 'Diseño minimalista y plano',
      '3d_cinematic': '3D cinematográfico (CGI)'
    }
  };
  assert.equal(new Set(expectedVisualStyles).size, 16);
  for (const plan of ['free_trial', 'pay_per_video', 'pro', 'unlimited']) {
    for (const language of ['en', 'es']) {
      let response;
      catalogRoute.stack[0].handle({ query: { plan, language } }, {
        status(code) { assert.equal(code, 200); return this; },
        json(body) { response = body; }
      });
      assert.equal(response.success, true);
      const formats = response.catalog.visualFormats.visualStyles;
      assert.deepEqual(formats.map(({ key }) => key), expectedVisualStyles);
      for (const format of formats) {
        const { key, family, label, availableForPlan } = format;
        assert.deepEqual(Object.keys(format).sort(), [
          'allowTextInImage', 'availableForPlan', 'family', 'isNew', 'key', 'label', 'trending'
        ]);
        assert.ok(expectedVisualFamilies[family].includes(key));
        assert.equal(availableForPlan, plan !== 'free_trial' || trialFormats.has(key));
        assert.equal(label, approvedLabels[language][key] ?? VISUAL_STYLES[key].label);
      }
    }
  }
});

test('Studio Lite admits all eligible visual format and narrative preset combinations', () => {
  let admitted = 0;
  let denied = 0;
  for (const plan of ['free_trial', 'pay_per_video', 'pro', 'unlimited']) {
    for (const preset of Object.values(narrativeFamilies).flat()) {
      for (const style of expectedVisualStyles) {
        const input = formatPayload(plan, preset, style);
        if (plan === 'free_trial' && !trialFormats.has(style)) {
          assert.throws(() => preparePipeline(input), formatDenied);
          denied++;
          continue;
        }
        const prepared = preparePipeline(input);
        assert.equal(prepared.jobSettings.presetKey, preset);
        assert.equal(prepared.jobSettings.visualStyle, style);
        assert.equal(prepared.currentPayload.userInputs.visualStyle, style);
        assert.equal(prepared.currentPayload.canonicalContext.visualStyle, style);
        assert.equal(prepared.resolvedParams.visualStyle, style);
        assert.equal(prepared.resolvedParams.visualFormat?.style?.key, style === '3d_render' ? style : undefined);
        assert.equal(resolveRenderConfig(prepared.currentPayload).visualStyle, style);
        admitted++;
      }
    }
  }
  assert.equal(admitted, 714);
  assert.equal(denied, 182);
});

test('Studio Lite resolves aliases and distinct 3D formats without changing historical render settings', () => {
  for (const [alias, canonical] of Object.entries({
    '3d_stylized': '3d_animation', comic: 'comic_book', flat_vector: 'minimalist_flat'
  })) {
    const input = formatPayload('pro', 'educational', alias);
    const prepared = preparePipeline(input);
    assert.equal(prepared.jobSettings.visualStyle, canonical);
    assert.equal(resolveParametersSafe(input).visualStyle, canonical);
    assert.equal(resolveRenderConfig(prepared.currentPayload).visualStyle, canonical);
  }
  for (const style of ['3d_render', '3d_cinematic']) {
    const input = formatPayload('pro', 'educational', style);
    assert.equal(resolveParametersSafe(input).visualStyle, style);
    const prepared = preparePipeline(input);
    assert.equal(prepared.currentPayload.canonicalContext.visualStyle, style);
    assert.equal(prepared.jobSettings.styleAnchor, VISUAL_STYLES[style].styleAnchor);
    if (style === '3d_render') {
      assert.deepEqual(prepared.resolvedParams.visualFormat.style, VISUAL_STYLES[style]);
    }
  }
  const historical = formatPayload('pro', 'educational', '3d_render');
  historical.meta.product = 'memories';
  const legacy = preparePipeline(historical);
  assert.equal(legacy.currentPayload.canonicalContext.visualStyle, '3d_cinematic');
  assert.equal(resolveRenderConfig(legacy.currentPayload).visualStyle, '3d_cinematic');
  const oldStudioLite = {
    ...legacy.currentPayload,
    canonicalContext: { ...legacy.currentPayload.canonicalContext, product: 'studio_lite' }
  };
  assert.equal(resolveRenderConfig(oldStudioLite).visualStyle, '3d_cinematic');
});

test('Studio Lite denies invalid explicit formats before a default can replace the selection', () => {
  for (const style of ['invalid_format', '', false]) {
    const input = formatPayload('pro', 'educational', style);
    assert.throws(() => preparePipeline(input), formatDenied);
    assert.throws(() => resolveParametersSafe(input), formatDenied);
    assert.equal(validateJobAgainstPlanPolicy({ visualStyle: style, plan: 'pro' }, {
      product: 'studio_lite'
    }).errors.some(violation => violation.field === 'visualStyle'), true);
  }
  const denied = formatPayload('free_trial', 'educational', '3d_render');
  assert.throws(() => resolveParametersSafe(denied), formatDenied);
  assert.equal(preparePipeline(formatPayload('free_trial', 'educational', 'flat_vector')).jobSettings.visualStyle, 'minimalist_flat');
});
