const assert = require('node:assert/strict');
const { test } = require('node:test');
const { registerHooks } = require('node:module');

require('dotenv').config = () => ({});

function stub(name, exports) {
  const id = require.resolve(name);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

let scriptedScenes;
let scriptedBoundaries;
let scriptRequest;
let audioScript;
let events;
let timelineFailure;
const stopAtVisual = new Error('offline stop at visual dispatch');
globalThis.cempaiSubtitleScriptFixture = request => {
  events.push('script');
  scriptRequest = request;
  return { text: JSON.stringify({ title: 'Fixture', scenes: scriptedScenes, ...scriptedBoundaries }) };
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
    audioScript = payload.llmDirective.structuredScript;
    assert.equal(payload.voiceId, payload.canonicalContext.voice.id);
    assert.equal(payload.llmDirective.voiceConfig.voiceId, payload.canonicalContext.voice.id);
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
const { VOICE_CATALOG } = require('../config/globals');

function prepared(language, hook, cta, styleKey = 'keyword_highlight', supportsAudioTags = false,
    rawContent = 'Fixture narration', { narrationMode = 'custom', mode = 'custom_script', durationSec = 30, voice = `${language}_voice_7` } = {}) {
  const result = preparePipeline({
    durationSec, aspectRatio: '9:16', visualStyle: 'realistic', mediaMode: 'static_only', voice,
    ...(narrationMode ? { narrationMode } : {}), customNarrationHook: hook, customOutroCta: cta,
    meta: { jobId: 'job_p07_corrective', userPlan: 'pro', product: 'studio_lite' },
    userInputs: { rawContent, mode, preset: 'educational', language },
    settings: { subtitles: { enabled: true, styleKey }, music: { enabled: false } }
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
      const payload = await generateStructuredScript(prepared(language, hook, cta,
        'keyword_highlight', tags, narrative, { mode: 'idea' }).currentPayload);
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
  const single = await generateStructuredScript(prepared('en', 'Opening words.', 'Final choice.',
    'keyword_highlight', false, 'Fixture narration', { mode: 'idea' }).currentPayload);
  const soleScene = single.llmDirective.structuredScript.scenes[0];
  assert.equal(soleScene.voiceoverText, 'Opening words. Final choice.');
  assert.equal(soleScene.spokenText, soleScene.voiceoverText);
  assert.deepEqual(soleScene.voiceDirection.emphasisPhrases, ['Opening', 'Final']);
});

test('semantic and speech guards run before dependent provider stages', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
  scriptedScenes = [scene('hook', 'Opening words.', ['stale']), scene('body', 'Fixture narration', []),
    scene('cta', 'Final choice.', ['closing'])];
  events = [];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.')),
    { code: 'SUBTITLE_KEYWORDS_UNAVAILABLE' });
  assert.deepEqual(events, ['script']);

  scriptedScenes = [scene('hook', 'Opening words.', []), scene('body', 'Fixture narration', []),
    scene('cta', 'Final choice.', [])];
  timelineFailure = Object.assign(new Error('Fixture timing rejected'), { code: 'SUBTITLE_TIMING_UNAVAILABLE' });
  events = [];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.', 'word_by_word')),
    { code: 'SUBTITLE_TIMING_UNAVAILABLE' });
  assert.deepEqual(events, ['script', 'audio', 'timeline']);

  timelineFailure = null;
  events = [];
  scriptedScenes = [scene('hook', 'Opening words.', []),
    scene('body', 'A coastal habitat shelters birds.', ['coastal habitat']),
    scene('cta', 'Final choice.', [])];
  await assert.rejects(runCompletePipeline(prepared('en', 'Opening words.', 'Final choice.',
    'keyword_highlight', false, 'A coastal habitat shelters birds.')), error => error === stopAtVisual);
  assert.deepEqual(events, ['script', 'audio', 'timeline', 'visual']);
});

test('a rewritten or translated Studio Lite Custom Script is rejected before voice synthesis', async () => {
  events = [];
  scriptedScenes = [scene('hook', 'Hola.', []), scene('body', 'The meaning was rewritten.', []),
    scene('cta', 'Gracias.', [])];
  await assert.rejects(runCompletePipeline(prepared('es', 'Hola.', 'Gracias.',
    'auto', false, 'El 50% cambió.')), { code: 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED' });
  assert.deepEqual(events, ['script']);
});

for (const [language, opening, body, closing] of [
  ['en', 'Why do tides rise?', 'The moon pulls on the ocean.', 'Watch the coast tonight.'],
  ['es', '¿Por qué sube la marea?', 'La luna atrae el océano.', 'Observa la costa esta noche.']
]) {
  test(`Custom Script preserves ${language} text for all three narration selections`, async (t) => {
    t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
    const boundaryFields = { hook: { text: opening }, cta: { text: closing } };
    for (const [narrationMode, rawContent, useCustomLines, lines] of [
      ['hook_and_cta', body, false, [opening, body, closing]],
      ['hook_and_cta', `${opening} ${body} ${closing}`, false, [opening, body, closing]],
      ['continuous', `${opening} ${body} ${closing}`, false, [opening, body, closing]],
      ['custom', body, true, [opening, body, closing]],
      ['custom', `${opening} ${body} ${closing}`, true, [`${opening} ${body}`, closing]],
    ]) {
      const run = prepared(language, useCustomLines ? opening : undefined, useCustomLines ? closing : undefined,
        'auto', false, rawContent, { narrationMode });
      scriptedScenes = lines.map((line, i) => scene(i === 0 ? 'hook' : i === lines.length - 1 ? 'cta' : 'body', line, []));
      scriptedBoundaries = boundaryFields;
      events = [];
      await assert.rejects(runCompletePipeline(run), error => error === stopAtVisual);
      assert.deepEqual(events, ['script', 'audio', 'visual']);
      assert.deepEqual(audioScript.scenes.map(({ voiceoverText }) => voiceoverText), lines);
      assert.deepEqual(audioScript.scenes.map(({ role }, i) => role), lines.map((_, i) =>
        narrationMode === 'continuous' ? 'body' : i === 0 ? 'hook' : i === lines.length - 1 ? 'cta' : 'body'));
      assert.equal(run.canonicalContext.voice.id, VOICE_CATALOG[`${language}_voice_7`].id);
      const { contents, config: { systemInstruction } } = scriptRequest;
      for (const prompt of [contents, systemInstruction]) {
        assert.doesNotMatch(prompt, /Let Gemini AI write|Author an organic opening|high-retention short-form social media hook/);
      }
      assert.match(systemInstruction, /Do not translate, summarize or paraphrase/);
      const expectedInstruction = narrationMode === 'hook_and_cta' ? /Reuse an existing hook/ :
        narrationMode === 'continuous' ? /leave "hook\.text" empty/ : /Use the supplied line exactly once/;
      assert.match(systemInstruction, expectedInstruction);
    }
    scriptedBoundaries = undefined;
  });
}

test('unauthorized, repeated and inconsistent Custom Script lines are rejected before synthesis', async () => {
  const hook = 'Where does the tide go?';
  const body = 'The sea recedes.';
  const cta = 'Visit the coast.';
  const makeScene = (role, text) => scene(role, text, []);
  for (const [narrationMode, original, lines] of [
    ['', body, [makeScene('hook', hook), makeScene('body', body)]],
    ['continuous', body, [makeScene('body', body), makeScene('cta', cta)]],
    ['hook_and_cta', `${hook} ${body}`, [makeScene('hook', hook), makeScene('body', `${hook} ${body}`)]],
    ['hook_and_cta', body, [makeScene('body', `${body} ${cta} Follow for more.`)]],
    ['hook_and_cta', body, [{ ...makeScene('body', body), spokenText: 'The sea rises.' }]],
    ['custom', body, [makeScene('hook', hook), makeScene('body', `${hook} ${body}`), makeScene('cta', cta)]],
  ]) {
    scriptedScenes = lines;
    scriptedBoundaries = { hook: { text: hook }, cta: { text: cta } };
    events = [];
    await assert.rejects(runCompletePipeline(prepared('en', narrationMode === 'custom' ? hook : undefined,
      narrationMode === 'custom' ? cta : undefined, 'auto', false, original, { narrationMode })),
    { code: 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED' });
    assert.deepEqual(events, ['script']);
  }
  scriptedBoundaries = undefined;
});

test('language revalidation retains a valid duration and rejects a stale voice or disallowed duration before dispatch', () => {
  const rawContent = 'The original script remains as written.';
  const switched = prepared('es', undefined, undefined, 'auto', false, rawContent,
    { narrationMode: 'continuous', durationSec: 60 });
  assert.equal(switched.targetDurationSeconds, 60);
  assert.equal(switched.canonicalContext.voice.key, 'es_voice_7');
  assert.equal(switched.currentPayload.userInputs.rawContent, rawContent);
  assert.throws(() => prepared('es', undefined, undefined, 'auto', false, rawContent,
    { narrationMode: 'continuous', durationSec: 60, voice: 'en_voice_7' }),
  error => error.violations.some(({ code }) => code === 'STUDIO_LITE_VOICE_INVALID'));
  assert.throws(() => prepared('es', undefined, undefined, 'auto', false, rawContent,
    { narrationMode: 'continuous', durationSec: 45 }),
  error => error.violations.some(({ field }) => field === 'durationSeconds'));
});

test('Custom Script rejects supplied boundary lines over the existing limit instead of clipping their wording', () => {
  const tooLong = 'a'.repeat(500);
  for (const [hook, cta, expectedCode] of [
    [tooLong, 'Gracias.', 'PLAN_CUSTOM_HOOK_TOO_LONG'],
    ['Hola.', tooLong, 'PLAN_CUSTOM_OUTRO_TOO_LONG']
  ]) {
    assert.throws(() => prepared('es', hook, cta, 'auto'),
      error => error.violations.some(({ code }) => code === expectedCode));
  }
});

test('one-sided Idea and Custom Script narration preserves the selected line without generating the missing side', async () => {
  for (const [language, intro, body, outro] of [
    ['en', 'Watch the tide.', 'The coast is changing.', 'Share your observation.'],
    ['es', 'Mira la marea.', 'La costa está cambiando.', 'Comparte tu observación.']
  ]) for (const [hook, cta] of [[intro, ''], ['', outro]]) for (const mode of ['idea', 'custom_script']) {
    const text = [hook, body, cta].filter(Boolean);
    const roles = [...(hook ? ['hook'] : []), 'body', ...(cta ? ['cta'] : [])];
    scriptedScenes = text.map((line, i) => scene(roles[i], line, []));
    scriptedBoundaries = { hook: { text: hook }, cta: { text: cta } };
    // For Custom Script the supplied boundary is already present in the original text.
    const run = prepared(language, hook, cta, 'auto', false, text.join(' '), { mode });
    events = [];
    await assert.rejects(runCompletePipeline(run), error => error === stopAtVisual);
    assert.deepEqual(events, ['script', 'audio', 'visual']);
    assert.deepEqual(audioScript.scenes.map(item => item.role), roles);
    assert.deepEqual(audioScript.scenes.map(item => item.voiceoverText), text);
    assert.deepEqual(audioScript.scenes.map(item => item.spokenText.replace(/\[[^\]]*\]/g, '').trim()), text);
    assert.match(scriptRequest.config.systemInstruction, hook ? /leave "cta\.text" empty|CLOSING \(NONE\)/ :
      /leave "hook\.text" empty|OPENING \(NONE\)/);
  }
  scriptedBoundaries = undefined;
});

test('Idea rejects generated content on a disabled side and duplicated custom boundary text before synthesis', async () => {
  const hook = 'Watch the tide.';
  const run = prepared('en', hook, '', 'auto', false, 'The coast is changing.', { mode: 'idea' });
  for (const [lines, cta] of [
    [[scene('hook', hook, []), scene('cta', 'Unrequested sign-off.', [])], 'Unrequested sign-off.'],
    [[scene('hook', hook, []), scene('body', hook + ' The coast is changing.', [])], '']
  ]) {
    scriptedScenes = lines;
    scriptedBoundaries = { hook: { text: hook }, cta: { text: cta } };
    events = [];
    await assert.rejects(runCompletePipeline(run), { code: 'STUDIO_LITE_NARRATION_RESULT_INVALID' });
    assert.deepEqual(events, ['script']);
  }
  scriptedBoundaries = undefined;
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
