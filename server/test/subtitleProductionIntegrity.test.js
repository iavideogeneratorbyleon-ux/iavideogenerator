const assert = require('node:assert/strict');
const { test } = require('node:test');
const { registerHooks } = require('node:module');

require('dotenv').config = () => ({});

function stub(name, exports) {
  const id = require.resolve(name);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

let scriptedScenes;
let events;
let timelineFailure;
const stopAtVisual = new Error('offline stop at visual dispatch');
globalThis.cempaiSubtitleScriptFixture = () => {
  events.push('script');
  return { text: JSON.stringify({ title: 'Fixture', scenes: scriptedScenes }) };
};
const modelFixture = 'data:text/javascript,' + encodeURIComponent(
  'export const Type = new Proxy({}, {get: (_, key) => key});' +
  'export class GoogleGenAI {models = {generateContent: globalThis.cempaiSubtitleScriptFixture};}'
);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@google/genai' && context.parentURL?.endsWith('/server/services/llmService.js')) {
      return { url: modelFixture, format: 'module', shortCircuit: true };
    }
    return next(specifier, context);
  }
});
stub('../services/audioService', {
  generateAllScenesAudio: async payload => {
    events.push('audio');
    return payload;
  }
});
stub('../services/visualService', {
  generateAllScenesVisuals: async () => {
    events.push('visual');
    throw stopAtVisual;
  }
});
stub('../services/musicService', {});
stub('../services/renderService', {
  prepareSubtitleTimeline: async () => {
    events.push('timeline');
    if (timelineFailure) throw timelineFailure;
    return {};
  }
});
const { preparePipeline, runCompletePipeline } = require('../services/pipelineService');
const { generateStructuredScript } = require('../services/llmService');
const { requireProductionEmphasis, matchNarrationTiming } = require('../utils/subtitleTiming');

function prepared(language, hook, cta, styleKey = 'keyword_highlight', supportsAudioTags = false, rawContent = 'Fixture narration') {
  const result = preparePipeline({
    durationSec: 30, aspectRatio: '9:16', visualStyle: 'realistic', mediaMode: 'static_only',
    narrationMode: 'custom', customNarrationHook: hook, customOutroCta: cta,
    meta: { jobId: 'job_p07_corrective', userPlan: 'pro', product: 'studio_lite' },
    userInputs: { rawContent, mode: 'custom_script', preset: 'educational', language },
    settings: { subtitles: { enabled: true, styleKey } }
  });
  const params = result.currentPayload.resolvedParams;
  params.voiceAndScript = {
    ...params.voiceAndScript, voice: { ...params.voiceAndScript?.voice, supportsAudioTags }
  };
  return result;
}

function scene(role, text, emphasisPhrases) {
  return {
    role, durationSeconds: 7, voiceoverText: text, spokenText: text,
    visualPrompt: 'Fixture landscape', voiceDirection: { emphasisPhrases }
  };
}

test('custom English and Spanish narration survives both speech paths and stale emphasis is excluded', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
  for (const [language, hook, cta, narrative, emphasis] of [
    ['en', 'Protect our coastline.', 'Join this Saturday.', 'The tide reshapes the coast.', 'reshapes the coast'],
    ['es', 'Protejamos la costa.', '¡Ven este sábado!', 'La marea transforma la costa.', 'transforma la costa']
  ]) {
    scriptedScenes = [
      scene('hook', 'An obsolete opening.', ['obsolete opening', hook.split(' ')[1]]),
      scene('body', narrative, [emphasis, {}, 17]),
      scene('cta', 'An obsolete closing.', ['obsolete closing'])
    ];
    for (const tags of [false, true]) {
      events = [];
      const payload = await generateStructuredScript(prepared(language, hook, cta, 'keyword_highlight', tags).currentPayload);
      const scenes = payload.llmDirective.structuredScript.scenes;
      assert.deepEqual(scenes.map(item => item.voiceoverText), [hook, narrative, cta]);
      assert.deepEqual(scenes.map(item => item.spokenText.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()),
        [hook, narrative, cta]);
      assert.deepEqual(scenes[1].voiceDirection.emphasisPhrases, [emphasis]);
      assert.deepEqual(scenes[2].voiceDirection.emphasisPhrases, []);
      assert.deepEqual(scenes[0].voiceDirection.emphasisPhrases, [hook.split(' ')[1]]);
      requireProductionEmphasis(scenes);
      assert.deepEqual(events, ['script']);
    }
  }
  scriptedScenes = [scene('hook', 'Obsolete lead.', ['Opening', 'Final'])];
  const single = await generateStructuredScript(prepared('en', 'Opening words.', 'Final choice.').currentPayload);
  const soleScene = single.llmDirective.structuredScript.scenes[0];
  assert.equal(soleScene.voiceoverText, 'Opening words. Final choice.');
  assert.equal(soleScene.spokenText, soleScene.voiceoverText);
  assert.deepEqual(soleScene.voiceDirection.emphasisPhrases, ['Opening', 'Final']);
});

test('semantic and speech guards run before dependent provider stages', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
  scriptedScenes = [scene('hook', 'Stale opening.', ['stale']), scene('cta', 'Stale closing.', ['closing'])];
  events = [];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.')),
    { code: 'SUBTITLE_KEYWORDS_UNAVAILABLE' });
  assert.deepEqual(events, ['script']);

  scriptedScenes = [scene('hook', 'Stale opening.', []), scene('body', 'Fixture narration', []),
    scene('cta', 'Stale closing.', [])];
  timelineFailure = Object.assign(new Error('Fixture timing rejected'), { code: 'SUBTITLE_TIMING_UNAVAILABLE' });
  events = [];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.', 'word_by_word')),
    { code: 'SUBTITLE_TIMING_UNAVAILABLE' });
  assert.deepEqual(events, ['script', 'audio', 'timeline']);

  timelineFailure = null;
  events = [];
  scriptedScenes = [scene('hook', 'Stale opening.', []),
    scene('body', 'A coastal habitat shelters birds.', ['coastal habitat']),
    scene('cta', 'Stale closing.', [])];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.',
    'keyword_highlight', false, 'A coastal habitat shelters birds.')), error => error === stopAtVisual);
  assert.deepEqual(events, ['script', 'audio', 'timeline', 'visual']);
});

test('a rewritten or translated Studio Lite Custom Script is rejected before voice synthesis', async () => {
  events = [];
  scriptedScenes = [scene('hook', 'Stale opening.', []), scene('body', 'The meaning was rewritten.', []),
    scene('cta', 'Stale closing.', [])];
  await assert.rejects(runCompletePipeline(prepared('es', 'Hola.', 'Gracias.',
    'auto', false, 'El 50% cambió.')), { code: 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED' });
  assert.deepEqual(events, ['script']);
});

test('speech timing requires complete scene-local coverage and preserves the displayed narration', () => {
  const source = [{ text: 'sí', start: 0.017, end: 0.19 },
    { text: 'méxico', start: 0.41, end: 0.803 }];
  assert.deepEqual(matchNarrationTiming('¡Sí, México!', source, 0.9), [
    { ...source[0], text: '¡Sí,' }, { ...source[1], text: 'México!' }
  ]);
  assert.deepEqual(matchNarrationTiming('¡Sí, México!', source.slice(0, 1), 0.9), []);
  assert.deepEqual(matchNarrationTiming('¡Sí, México!', source, 0.8), []);
  assert.deepEqual(matchNarrationTiming('1.5', [{ text: '15', start: 0, end: 1 }], 1.1), []);
});
