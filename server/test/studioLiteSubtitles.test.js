const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PLAN_POLICIES } = require('../config/globals');
const { buildJobSettings } = require('../config/params/buildJobSettings');
const { resolveSubtitleParams } = require('../config/params/subtitleParams');
const { choices, groups, styles, accentStyles, baseBoxes } = require('../config/studioLiteSubtitles.json');
const families = require('../config/studioLiteNarrativePresets.json');
const { readTimedWords, readAlignmentWords, highlightKeywordCues } = require('../utils/subtitleTiming');

const presets = Object.values(families).flat();
const plans = Object.keys(PLAN_POLICIES);
const deny = { code: 'PLAN_POLICY_VIOLATION', statusCode: 403 };

function settings(plan, styleKey, extra = {}) {
  return buildJobSettings({
    settings: { subtitles: { styleKey } },
    ...extra
  }, PLAN_POLICIES[plan], { product: 'studio_lite' }).settings.subtitles;
}

test('all 56 Studio Lite preset/treatment combinations retain the preset palette', () => {
  assert.equal(new Set(presets).size, 14);
  assert.deepEqual(Object.keys(choices), ['auto', 'enhanced', 'keyword_highlight', 'word_by_word', 'none']);
  const pairs = new Set();
  const defaultPalettes = new Set();
  for (const preset of presets) {
    for (const [choice, config] of Object.entries(choices)) {
      for (const plan of plans) {
        if (plan === 'free_trial' && config.paidOnly) {
          assert.throws(() => settings(plan, choice), deny);
          continue;
        }
        const selection = settings(plan, choice);
        const resolved = resolveSubtitleParams({ preset, plan, studioLiteSelection: selection });
        assert.equal(resolved.videoMeta.enabled, choice !== 'none');
        assert.equal(resolved.treatment, config.treatment);
        if (choice === 'none') continue;
        pairs.add(preset + ':' + choice);
        const id = groups[preset][config.styleIndex];
        assert.equal(resolved.styleKey, id);
        const box = config.styleIndex === 0 && styles[baseBoxes[preset]];
        const palette = {};
        for (const field of ['fontFamily', 'rgba', 'outlineRgba', 'boxRgba', 'showBox']) {
          palette[field] = field === 'boxRgba' || field === 'showBox'
            ? box?.[field] ?? styles[id][field] : styles[id][field];
          assert.deepEqual(resolved.style[field], palette[field], preset + ':' + choice);
        }
        if (choice === 'auto') defaultPalettes.add(JSON.stringify(palette));
        if (['keyword', 'word'].includes(config.treatment)) {
          assert.deepEqual(resolved.accentRgba, styles[accentStyles[preset]].rgba);
          assert.notDeepEqual(resolved.accentRgba, resolved.style.rgba);
        }
      }
    }
  }
  assert.equal(pairs.size, 56);
  assert.equal(defaultPalettes.size, 14);
});

test('Studio Lite treats legacy paid styles, disabled subtitles and invalid choices explicitly', () => {
  assert.equal(settings('pay_per_video', 'educational_cyan').styleKey, 'educational_cyan');
  assert.throws(() => settings('free_trial', 'educational_cyan'), deny);
  assert.equal(settings('free_trial', 'none').enabled, false);
  assert.equal(settings('free_trial', 'auto', { videoConfig: { subtitles: false } }).enabled, false);
  assert.throws(() => settings('pro', 'word_by_word', { subtitleStyle: 'enhanced' }), deny);
  for (const style of ['', 'unknown', ['auto'], 17]) assert.throws(() => settings('pro', style), deny);
  const existing = buildJobSettings({ subtitleStyle: 'unknown' }, PLAN_POLICIES.pro,
    { product: 'memories' }).settings.subtitles;
  assert.equal(existing.styleKey, 'unknown');
});

test('provider word and character timing preserves exact values and rejects invalid intervals', () => {
  const example = [
    { text: '¿Qué', start: 0.041, end: 0.322 },
    { text: ' ', type: 'spacing' },
    { text: 'cambió?', start: 0.417, end: 1.08 }
  ];
  assert.deepEqual(readTimedWords(example), [example[0], example[2]]);
  assert.deepEqual(readTimedWords([{ text: 'Qué', start: null, end: 0.5 }]), []);
  assert.deepEqual(readTimedWords([{ text: 'Qué', start: 0.1, end: 0.2 },
    { text: 'hoy', start: 0.15, end: 0.4 }]), []);
  assert.deepEqual(readTimedWords(example, 1), []);
  assert.deepEqual(readAlignmentWords({
    characters: ['S', 'í', ' ', 'h', 'o', 'y'],
    character_start_times_seconds: [0, 0.25, 0.4, 0.53, 0.6, 0.7],
    character_end_times_seconds: [0.2, 0.4, 0.5, 0.58, 0.65, 1.04]
  }), [
    { text: 'Sí', start: 0, end: 0.4 },
    { text: 'hoy', start: 0.53, end: 1.04 }
  ]);
  assert.deepEqual(readAlignmentWords({ characters: ['S'], character_start_times_seconds: [0] }), []);
});

test('semantic emphasis marks exact phrase tokens across natural cue breaks', () => {
  const cues = [
    { text: 'El cambio climático', start: 0, end: 1.4 },
    { text: 'afecta a México.', start: 1.5, end: 2.6 }
  ];
  const annotated = highlightKeywordCues(cues, ['cambio climático afecta', 'México', 'no coincide']);
  assert.deepEqual(annotated.map(cue => cue.highlight), [[1, 2], [0, 2]]);
  assert.deepEqual(annotated.map(({ text, start, end }) => ({ text, start, end })), cues);
});
