// server/config/params/voiceAndScriptParams.js
const {
  GLOBALS,
  VOICE_AND_SCRIPT_DEFAULTS: GLOBAL_VOICE_AND_SCRIPT,
  AUDIO_MIX_DEFAULTS: GLOBAL_AUDIO_MIX,
  SFX_DEFAULTS: GLOBAL_SFX,
  VOICE_CATALOG,
  getStudioLiteVoices,
  VOICE_PRESET_OVERRIDES,
  SAFETY_LIMITS,
  PLAN_POLICIES
} = require('../globals');
const { clampNumber, normalizeKey } = require('../../utils/sharedHelpers');
const { normalizePresetKey, resolvePresetParams } = require('./presetParams');
const { normalizeVisualMediaModeKey } = require('./visualFormatParams');

const VOICE_AND_SCRIPT_DEFAULTS = {
  defaultLanguage: GLOBAL_VOICE_AND_SCRIPT?.defaultLanguage || 'es',
  spanishPrefix: GLOBAL_VOICE_AND_SCRIPT?.spanishPrefix || 'es',
  defaultPlanKey: GLOBAL_VOICE_AND_SCRIPT?.defaultPlanKey || 'free_trial',
  defaultPresetKey: GLOBAL_VOICE_AND_SCRIPT?.defaultPresetKey || 'default',
  defaultMediaModeKey:
    GLOBAL_VOICE_AND_SCRIPT?.defaultMediaModeKey || 'static_only',
  defaultMode: GLOBAL_VOICE_AND_SCRIPT?.defaultMode || 'idea',
  scriptMode: GLOBAL_VOICE_AND_SCRIPT?.scriptMode || 'script',
  defaultDurationSeconds: GLOBAL_VOICE_AND_SCRIPT?.defaultDurationSeconds ?? 30,
  defaultWordsPerMinuteTarget:
    GLOBAL_VOICE_AND_SCRIPT?.defaultWordsPerMinuteTarget ?? 145,
  defaultEndingBufferSeconds:
    GLOBAL_VOICE_AND_SCRIPT?.defaultEndingBufferSeconds ?? 1.5,
  defaultMaxSfxCues: GLOBAL_VOICE_AND_SCRIPT?.defaultMaxSfxCues ?? 2,
  defaultSceneSplitRatios: {
    hook: GLOBAL_VOICE_AND_SCRIPT?.defaultSceneSplitRatios?.hook ?? 0.2,
    body: GLOBAL_VOICE_AND_SCRIPT?.defaultSceneSplitRatios?.body ?? 0.65,
    cta: GLOBAL_VOICE_AND_SCRIPT?.defaultSceneSplitRatios?.cta ?? 0.15
  },
  keepCleanVoiceoverText:
    GLOBAL_VOICE_AND_SCRIPT?.keepCleanVoiceoverText ?? true,
  fallbackVoicesByLang: {
    es: GLOBAL_VOICE_AND_SCRIPT?.fallbackVoicesByLang?.es || 'es_voice_1',
    en: GLOBAL_VOICE_AND_SCRIPT?.fallbackVoicesByLang?.en || 'en_voice_1'
  },
  voiceSettingsFallback: {
    speed: {
      min:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.speed?.min ??
        SAFETY_LIMITS?.voiceSpeed?.min ??
        0.5,
      max:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.speed?.max ??
        SAFETY_LIMITS?.voiceSpeed?.max ??
        2.0,
      defaultValue:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.speed?.defaultValue ??
        SAFETY_LIMITS?.voiceSpeed?.defaultValue ??
        1.0
    },
    stability: {
      min:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.stability?.min ??
        SAFETY_LIMITS?.voiceStability?.min ??
        0,
      max:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.stability?.max ??
        SAFETY_LIMITS?.voiceStability?.max ??
        1,
      defaultValue:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.stability?.defaultValue ??
        SAFETY_LIMITS?.voiceStability?.defaultValue ??
        0.5
    },
    style: {
      min:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.style?.min ??
        SAFETY_LIMITS?.voiceStyle?.min ??
        0,
      max:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.style?.max ??
        SAFETY_LIMITS?.voiceStyle?.max ??
        1,
      defaultValue:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.style?.defaultValue ??
        SAFETY_LIMITS?.voiceStyle?.defaultValue ??
        0
    },
    similarity_boost: {
      min:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.similarity_boost?.min ??
        SAFETY_LIMITS?.voiceSimilarity?.min ??
        0,
      max:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.similarity_boost?.max ??
        SAFETY_LIMITS?.voiceSimilarity?.max ??
        1,
      defaultValue:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.similarity_boost
          ?.defaultValue ??
        SAFETY_LIMITS?.voiceSimilarity?.defaultValue ??
        0.75
    },
    endingBufferSeconds: {
      min:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.endingBufferSeconds?.min ??
        SAFETY_LIMITS?.endingBufferSeconds?.min ??
        0,
      max:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.endingBufferSeconds?.max ??
        SAFETY_LIMITS?.endingBufferSeconds?.max ??
        10,
      defaultValue:
        GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.endingBufferSeconds
          ?.defaultValue ??
        SAFETY_LIMITS?.endingBufferSeconds?.defaultValue ??
        1.5
    },
    useSpeakerBoost:
      GLOBAL_VOICE_AND_SCRIPT?.voiceSettingsFallback?.useSpeakerBoost ?? true
  },
  audioMix: {
    fadeInSeconds: GLOBAL_AUDIO_MIX?.fadeInSeconds ?? 1.0,
    fadeOutSeconds: GLOBAL_AUDIO_MIX?.fadeOutSeconds ?? 2.0,
    duckingEnabled: GLOBAL_AUDIO_MIX?.duckingEnabled ?? true,
    duckedVolumeRatio: GLOBAL_AUDIO_MIX?.duckedVolumeRatio ?? 0.42,
    voiceNormalizationLufs: GLOBAL_AUDIO_MIX?.voiceNormalizationLufs ?? -14,
    baseMusicVolume: GLOBAL_AUDIO_MIX?.baseMusicVolume ?? 0.18
  },
  sfx: {
    enabled: GLOBAL_SFX?.enabled ?? false,
    maxCuesPerVideo: GLOBAL_SFX?.maxCuesPerVideo ?? 0,
    allowedCategories: Array.isArray(GLOBAL_SFX?.allowedCategories)
      ? [...GLOBAL_SFX.allowedCategories]
      : ['whoosh', 'impact', 'ambient', 'ui_click', 'riser', 'foley_subtle'],
    allowedTimings: Array.isArray(GLOBAL_SFX?.allowedTimings)
      ? [...GLOBAL_SFX.allowedTimings]
      : ['on_enter', 'mid_scene', 'on_beat'],
    preferredCategories: Array.isArray(GLOBAL_SFX?.preferredCategories)
      ? [...GLOBAL_SFX.preferredCategories]
      : ['whoosh', 'ambient', 'impact'],
    defaultGain: GLOBAL_SFX?.defaultGain ?? 0.18,
    minGain: GLOBAL_SFX?.minGain ?? 0.08,
    maxGain: GLOBAL_SFX?.maxGain ?? 0.28,
    enabledMediaModes: Array.isArray(GLOBAL_SFX?.enabledMediaModes)
      ? [...GLOBAL_SFX.enabledMediaModes]
      : ['motion_image', 'mixed', 'video_clip'],
    disabledPresets: Array.isArray(GLOBAL_SFX?.disabledPresets)
      ? [...GLOBAL_SFX.disabledPresets]
      : ['minimalist'],
    categoriesByPreset: {
      ...(GLOBAL_SFX?.categoriesByPreset || {})
    },
    priorityRule:
      GLOBAL_SFX?.priorityRule || 'voice_first_sfx_accent_music_ducked'
  }
};

function normalizeLanguageKey(
  rawLang = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage
) {
  const cleaned = String(rawLang || VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage)
    .trim()
    .toLowerCase();
  return cleaned.startsWith(VOICE_AND_SCRIPT_DEFAULTS.spanishPrefix)
    ? 'es'
    : 'en';
}

function getAllowedDurationsForPlan(planKey) {
  const normalizedPlan = normalizeKey(
    planKey,
    {},
    PLAN_POLICIES || {},
    VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey
  );
  const policy = PLAN_POLICIES?.[normalizedPlan] || {};
  const list =
    Array.isArray(policy.allowedDurationsSec) &&
    policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec
      : Array.isArray(policy.allowedDurations) &&
          policy.allowedDurations.length > 0
        ? policy.allowedDurations
        : [VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds];
  return list.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
}

function getMaxDurationForPlan(planKey) {
  const normalizedPlan = normalizeKey(
    planKey,
    {},
    PLAN_POLICIES || {},
    VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey
  );
  const policy = PLAN_POLICIES?.[normalizedPlan] || {};
  if (Number.isFinite(Number(policy.maxDurationSeconds))) {
    return Number(policy.maxDurationSeconds);
  }
  const allowed = getAllowedDurationsForPlan(normalizedPlan);
  return Math.max(...allowed, VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds);
}

function resolveStudioLiteVoiceSelection(input, plan) {
  const scopes = [input, input.meta, input.userInputs, input.settings, input.voiceConfig,
    input.voice, input.videoConfig, input.config, input.llmDirective, input.llmDirective?.voiceConfig]
    .filter(scope => scope && typeof scope === 'object');
  const invalid = (field, reason, code = 'STUDIO_LITE_VOICE_INVALID') => {
    throw Object.assign(new Error(reason), {
      code: 'PLAN_POLICY_VIOLATION', statusCode: 403, violations: [{ field, code, reason }]
    });
  };

  const requestedLanguages = scopes.map(scope => scope.language).filter(value => value != null);
  const parseLanguage = value => {
    if (typeof value !== 'string') return null;
    const key = value.trim().toLowerCase().replace('_', '-');
    return /^(en|es)(?:-[a-z]{2})?$/.test(key) ? key.slice(0, 2) : null;
  };
  const languages = requestedLanguages.map(parseLanguage);
  if (languages.includes(null) || new Set(languages).size > 1) {
    invalid('language', 'Select one supported production language.', 'STUDIO_LITE_LANGUAGE_INVALID');
  }

  const identifiers = scopes.flatMap(scope => [scope.voiceKey, scope.voiceId, scope.voiceSlot,
    typeof scope.voice === 'object' && scope === input ? undefined : scope.voice]);
  if (Array.isArray(input.voice)) invalid('voiceKey', 'Select one valid Studio Lite voice.');
  identifiers.push(input.voiceConfig?.key, input.voice?.key);
  const catalog = [...getStudioLiteVoices('en', plan), ...getStudioLiteVoices('es', plan)];
  let selected;
  for (const value of identifiers.filter(value => value != null)) {
    const id = typeof value === 'string' ? value.trim() : '';
    const match = id && catalog.find(item => item.key === id || item.id === id);
    if (!match || (selected && selected.key !== match.key)) {
      invalid('voiceKey', 'Select one valid Studio Lite voice.');
    }
    selected = match;
  }
  const language = languages[0] || selected?.language || VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage;
  if (selected && selected.language !== language) {
    invalid('voiceKey', 'The selected voice does not match the production language.');
  }
  selected ??= catalog.find(item => item.language === language && item.enabled !== false && item.availableForPlan);
  if (!selected || selected.enabled === false || !selected.availableForPlan || !selected.id) {
    invalid('voiceKey', 'The selected voice is unavailable for the authenticated plan.', 'PLAN_VOICE_NOT_ALLOWED');
  }
  return selected;
}

function resolveVoiceId({
  voiceId = null,
  voiceKey = null,
  language = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage,
  planKey = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey,
  voiceCatalog = VOICE_CATALOG
} = {}) {
  const langKey = normalizeLanguageKey(language);
  const catalog =
    voiceCatalog && typeof voiceCatalog === 'object'
      ? voiceCatalog
      : VOICE_CATALOG || {};
  const entries = Object.entries(catalog);

  const fallbackKey =
    VOICE_AND_SCRIPT_DEFAULTS.fallbackVoicesByLang[langKey] ||
    (langKey === 'es' ? 'es_voice_1' : 'en_voice_1');

  const planPolicy =
    PLAN_POLICIES?.[planKey] ||
    PLAN_POLICIES?.[VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey] ||
    {};
  const allowProVoices = Boolean(planPolicy.allowProVoices);

  let matchedKey = null;
  let matchedMeta = null;

  if (voiceKey) {
    const cleanedKey = String(voiceKey).trim();
    if (catalog[cleanedKey]) {
      matchedKey = cleanedKey;
      matchedMeta = catalog[cleanedKey];
    } else {
      const found = entries.find(
        ([k, v]) =>
          k === cleanedKey ||
          v?.name === cleanedKey ||
          v?.voiceName === cleanedKey
      );
      if (found) {
        [matchedKey, matchedMeta] = found;
      }
    }
  }

  if (!matchedMeta && voiceId) {
    const cleanedId = String(voiceId).trim();
    const found = entries.find(
      ([k, v]) => v?.id === cleanedId || k === cleanedId
    );
    if (found) {
      [matchedKey, matchedMeta] = found;
    } else {
      return {
        voiceId: cleanedId,
        voiceKey: null,
        voiceName: null,
        language: langKey,
        tier: 'custom',
        isFallback: false
      };
    }
  }

  if (matchedMeta && matchedMeta.tier === 'pro' && !allowProVoices) {
    matchedKey = null;
    matchedMeta = null;
  }

  if (!matchedMeta) {
    matchedKey = catalog[fallbackKey]
      ? fallbackKey
      : entries.find(
          ([, v]) => v?.language === langKey && v?.tier === 'free'
        )?.[0] ||
        entries[0]?.[0] ||
        null;
    matchedMeta = matchedKey ? catalog[matchedKey] : null;
  }

  return {
    voiceId: matchedMeta?.id || String(voiceId || '').trim() || null,
    voiceKey: matchedKey,
    voiceName: matchedMeta?.voiceName || matchedMeta?.name || null,
    language: matchedMeta?.language || langKey,
    tier: matchedMeta?.tier || 'free',
    isFallback: !voiceId && !voiceKey
  };
}

function resolveVoiceSettings({
  preset = VOICE_AND_SCRIPT_DEFAULTS.defaultPresetKey,
  voiceKey = null,
  presetOverrides = {},
  voiceOverrides = {}
} = {}) {
  const presetCfg = resolvePresetParams(preset, { overrides: presetOverrides });
  const baseVoice = presetCfg.voice?.settings || {};
  const modifiers = presetCfg.voice?.modifiers || {};
  const fallbackCfg = VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback;

  const voiceOverrideMap =
    GLOBALS?.VOICE_PRESET_OVERRIDES || VOICE_PRESET_OVERRIDES || {};
  const perVoicePresetMod =
    voiceKey && voiceOverrideMap[voiceKey]?.[presetCfg.key]
      ? voiceOverrideMap[voiceKey][presetCfg.key]
      : {};

  const rawSpeed =
    voiceOverrides.speed ??
    perVoicePresetMod.speed ??
    (baseVoice.speed ?? fallbackCfg.speed.defaultValue) +
      (modifiers.speedDelta ?? 0);

  const rawStability =
    voiceOverrides.stability ??
    perVoicePresetMod.stability ??
    (baseVoice.stability ?? fallbackCfg.stability.defaultValue) +
      (modifiers.stabilityDelta ?? 0);

  const rawStyle =
    voiceOverrides.style ??
    perVoicePresetMod.style ??
    (baseVoice.style ?? fallbackCfg.style.defaultValue) +
      (modifiers.styleDelta ?? 0);

  const rawSimilarity =
    voiceOverrides.similarity_boost ??
    voiceOverrides.similarityBoost ??
    perVoicePresetMod.similarity_boost ??
    baseVoice.similarity_boost ??
    fallbackCfg.similarity_boost.defaultValue;

  const endingBufferSeconds = clampNumber(
    voiceOverrides.endingBufferSeconds ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultEndingBufferSeconds,
    fallbackCfg.endingBufferSeconds.min,
    fallbackCfg.endingBufferSeconds.max,
    2
  );

  return {
    speed: clampNumber(
      rawSpeed,
      fallbackCfg.speed.min,
      fallbackCfg.speed.max,
      2
    ),
    stability: clampNumber(
      rawStability,
      fallbackCfg.stability.min,
      fallbackCfg.stability.max,
      2
    ),
    style: clampNumber(
      rawStyle,
      fallbackCfg.style.min,
      fallbackCfg.style.max,
      2
    ),
    similarity_boost: clampNumber(
      rawSimilarity,
      fallbackCfg.similarity_boost.min,
      fallbackCfg.similarity_boost.max,
      2
    ),
    use_speaker_boost:
      voiceOverrides.use_speaker_boost ??
      voiceOverrides.useSpeakerBoost ??
      baseVoice.use_speaker_boost ??
      fallbackCfg.useSpeakerBoost,
    endingBufferSeconds
  };
}

function resolveDurationScriptProfile({
  durationSeconds = VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds,
  planKey = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey,
  wordsPerMinuteTarget = VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
  sceneSplitRatios = VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios
} = {}) {
  const maxAllowed = getMaxDurationForPlan(planKey);
  const requested = Number(durationSeconds);
  const clampedSeconds = clampNumber(
    Number.isFinite(requested) && requested > 0
      ? requested
      : VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds,
    5,
    Math.max(5, maxAllowed),
    0
  );

  const wpm = clampNumber(wordsPerMinuteTarget, 80, 240, 0);
  const targetWordCount = Math.max(
    10,
    Math.round((clampedSeconds / 60) * wpm)
  );

  const ratios = {
    hook:
      sceneSplitRatios?.hook ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios.hook,
    body:
      sceneSplitRatios?.body ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios.body,
    cta:
      sceneSplitRatios?.cta ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios.cta
  };

  return {
    durationSeconds: clampedSeconds,
    maxAllowedDurationSeconds: maxAllowed,
    allowedDurationsSeconds: getAllowedDurationsForPlan(planKey),
    wordsPerMinuteTarget: wpm,
    targetWordCount,
    sceneSplitRatios: ratios,
    sceneBudgets: {
      hookWords: Math.max(3, Math.round(targetWordCount * ratios.hook)),
      bodyWords: Math.max(6, Math.round(targetWordCount * ratios.body)),
      ctaWords: Math.max(3, Math.round(targetWordCount * ratios.cta))
    }
  };
}

function resolveVoiceAndScriptParams({
  mode = VOICE_AND_SCRIPT_DEFAULTS.defaultMode,
  language = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage,
  planKey = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey,
  preset = VOICE_AND_SCRIPT_DEFAULTS.defaultPresetKey,
  mediaMode = VOICE_AND_SCRIPT_DEFAULTS.defaultMediaModeKey,
  durationSeconds = VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds,
  voiceId = null,
  voiceKey = null,
  voiceCatalog = VOICE_CATALOG,
  presetOverrides = {},
  voiceOverrides = {},
  audioMixOverrides = {},
  sfxOverrides = {},
  scriptOverrides = {}
} = {}) {
  const normalizedPresetKey = normalizePresetKey(preset);
  const presetCfg = resolvePresetParams(normalizedPresetKey, {
    overrides: presetOverrides
  });
  const normalizedMediaModeKey = normalizeVisualMediaModeKey(mediaMode);

  const voiceIdentity = resolveVoiceId({
    voiceId,
    voiceKey,
    language,
    planKey,
    voiceCatalog
  });

  const voiceSettings = resolveVoiceSettings({
    preset: normalizedPresetKey,
    voiceKey: voiceIdentity.voiceKey,
    presetOverrides,
    voiceOverrides
  });

  const durationProfile = resolveDurationScriptProfile({
    durationSeconds,
    planKey,
    wordsPerMinuteTarget:
      scriptOverrides.wordsPerMinuteTarget ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
    sceneSplitRatios:
      scriptOverrides.sceneSplitRatios ??
      VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios
  });

  const audioMix = {
    ...VOICE_AND_SCRIPT_DEFAULTS.audioMix,
    fadeOutSeconds:
      presetCfg.musicDirective?.fadeOutSeconds ??
      VOICE_AND_SCRIPT_DEFAULTS.audioMix.fadeOutSeconds,
    baseMusicVolume:
      presetCfg.musicDirective?.baseVolume ??
      VOICE_AND_SCRIPT_DEFAULTS.audioMix.baseMusicVolume,
    ...(audioMixOverrides || {})
  };

  const sfxBase = VOICE_AND_SCRIPT_DEFAULTS.sfx;
  const presetDisabledSfx =
    Array.isArray(sfxBase.disabledPresets) &&
    sfxBase.disabledPresets.includes(normalizedPresetKey);
  const modeSupportsSfx =
    Array.isArray(sfxBase.enabledMediaModes) &&
    sfxBase.enabledMediaModes.includes(normalizedMediaModeKey);

  const sfxEnabled =
    sfxOverrides.enabled !== undefined
      ? Boolean(sfxOverrides.enabled)
      : !presetDisabledSfx && modeSupportsSfx && Boolean(sfxBase.enabled);

  const sfxMaxCues =
    sfxOverrides.maxCuesPerVideo !== undefined
      ? Number(sfxOverrides.maxCuesPerVideo)
      : sfxEnabled
        ? Math.max(
            1,
            sfxBase.maxCuesPerVideo ||
              VOICE_AND_SCRIPT_DEFAULTS.defaultMaxSfxCues
          )
        : 0;

  const sfxCategories =
    sfxOverrides.allowedCategories ||
    sfxBase.categoriesByPreset?.[normalizedPresetKey] ||
    sfxBase.allowedCategories;

  const sfx = {
    ...sfxBase,
    ...(sfxOverrides || {}),
    enabled: sfxEnabled,
    maxCuesPerVideo: Number.isFinite(sfxMaxCues) ? Math.max(0, sfxMaxCues) : 0,
    allowedCategories: sfxCategories
  };

  const cleanedMode = normalizeKey(mode, {}, {}, VOICE_AND_SCRIPT_DEFAULTS.defaultMode);
  const isScriptMode = cleanedMode === VOICE_AND_SCRIPT_DEFAULTS.scriptMode;

  return {
    mode: isScriptMode
      ? VOICE_AND_SCRIPT_DEFAULTS.scriptMode
      : VOICE_AND_SCRIPT_DEFAULTS.defaultMode,
    language: voiceIdentity.language,
    planKey,
    presetKey: normalizedPresetKey,
    mediaModeKey: normalizedMediaModeKey,
    voice: {
      ...voiceIdentity,
      settings: voiceSettings,
      tags: presetCfg.voice?.tags || {}
    },
    script: {
      ...presetCfg.scriptDirective,
      ...durationProfile,
      keepCleanVoiceoverText:
        scriptOverrides.keepCleanVoiceoverText ??
        VOICE_AND_SCRIPT_DEFAULTS.keepCleanVoiceoverText,
      ...(scriptOverrides || {})
    },
    audioMix,
    sfx
  };
}

module.exports = {
  resolveStudioLiteVoiceSelection,
  VOICE_AND_SCRIPT_DEFAULTS,
  resolveVoiceId,
  resolveVoiceSettings,
  resolveDurationScriptProfile,
  resolveVoiceAndScriptParams
};
