// server/config/params/voiceAndScriptParams.js
const {
  GLOBALS,
  VOICE_CATALOG,
  STUDIO_LITE_VOICES_BY_LANG,
  VOICE_PRESET_OVERRIDES,
  SAFETY_LIMITS,
  PLAN_POLICIES,
  RENDER_DEFAULTS,
  resolveVoiceModelId,
  modelSupportsAudioTags
} = require('../globals');
const { clampNumber } = require('../../utils/sharedHelpers');
const { resolvePresetParams } = require('./presetParams');

const GLOBAL_VOICE_SCRIPT_DEFAULTS =
  GLOBALS && typeof GLOBALS.VOICE_AND_SCRIPT_DEFAULTS === 'object'
    ? GLOBALS.VOICE_AND_SCRIPT_DEFAULTS
    : {};
const GLOBAL_AUDIO_MIX =
  GLOBALS && typeof GLOBALS.AUDIO_MIX_DEFAULTS === 'object'
    ? GLOBALS.AUDIO_MIX_DEFAULTS
    : {};
const GLOBAL_SFX_DEFAULTS =
  GLOBALS && typeof GLOBALS.SFX_DEFAULTS === 'object'
    ? GLOBALS.SFX_DEFAULTS
    : {};

const VOICE_AND_SCRIPT_DEFAULTS = {
  defaultLanguage: GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultLanguage || 'en',
  spanishPrefix: GLOBAL_VOICE_SCRIPT_DEFAULTS.spanishPrefix || 'es',
  defaultPlanKey: GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultPlanKey || 'free_trial',
  defaultPresetKey: GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultPresetKey || 'default',
  defaultMediaModeKey:
    GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultMediaModeKey ||
    RENDER_DEFAULTS?.defaultMediaMode ||
    'static_only',
  defaultMode: GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultMode || 'idea',
  scriptMode: GLOBAL_VOICE_SCRIPT_DEFAULTS.scriptMode || 'script',
  defaultDurationSeconds:
    GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultDurationSeconds ??
    PLAN_POLICIES?.free_trial?.defaultDurationSeconds ??
    30,
  defaultWordsPerMinuteTarget:
    GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget ?? 145,
  defaultEndingBufferSeconds:
    GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultEndingBufferSeconds ?? 1.5,
  defaultMaxSfxCues: GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultMaxSfxCues ?? 2,
  defaultSceneSplitRatios: {
    hook: 0.2,
    body: 0.65,
    cta: 0.15,
    ...(GLOBAL_VOICE_SCRIPT_DEFAULTS.defaultSceneSplitRatios || {})
  },
  keepCleanVoiceoverText:
    GLOBAL_VOICE_SCRIPT_DEFAULTS.keepCleanVoiceoverText ?? true,
  fallbackVoicesByLang: {
    es: 'es_voice_1',
    en: 'en_voice_1',
    ...(GLOBAL_VOICE_SCRIPT_DEFAULTS.fallbackVoicesByLang || {})
  },
  voiceSettingsFallback: {
    speed: { min: 0.5, max: 2.0, defaultValue: 1.0 },
    stability: { min: 0, max: 1, defaultValue: 0.5 },
    style: { min: 0, max: 1, defaultValue: 0 },
    similarity_boost: { min: 0, max: 1, defaultValue: 0.75 },
    endingBufferSeconds: { min: 0, max: 10, defaultValue: 1.5 },
    useSpeakerBoost: true
  },
  audioMix: {
    fadeInSeconds: GLOBAL_AUDIO_MIX.fadeInSeconds ?? 1.0,
    fadeOutSeconds: GLOBAL_AUDIO_MIX.fadeOutSeconds ?? 2.0,
    duckingEnabled: GLOBAL_AUDIO_MIX.duckingEnabled ?? true,
    duckedVolumeRatio: GLOBAL_AUDIO_MIX.duckedVolumeRatio ?? 0.42,
    voiceNormalizationLufs: GLOBAL_AUDIO_MIX.voiceNormalizationLufs ?? -14,
    baseMusicVolume: GLOBAL_AUDIO_MIX.baseMusicVolume ?? 0.18
  },
  sfx: {
    allowedCategories: GLOBAL_SFX_DEFAULTS.allowedCategories || [
      'whoosh',
      'impact',
      'ambient',
      'ui_click',
      'riser',
      'foley_subtle'
    ],
    allowedTimings: GLOBAL_SFX_DEFAULTS.allowedTimings || [
      'on_enter',
      'mid_scene',
      'on_beat'
    ],
    defaultGain: GLOBAL_SFX_DEFAULTS.defaultGain ?? 0.18,
    minGain: GLOBAL_SFX_DEFAULTS.minGain ?? 0.08,
    maxGain: GLOBAL_SFX_DEFAULTS.maxGain ?? 0.28,
    enabledMediaModes: GLOBAL_SFX_DEFAULTS.enabledMediaModes || [
      'motion_images_only',
      'video_clips_only',
      'hybrid_stills_motion',
      'hybrid_stills_clips',
      'hybrid_full_mix'
    ],
    disabledPresets: GLOBAL_SFX_DEFAULTS.disabledPresets || ['minimalist'],
    categoriesByPreset: {
      cinematic: ['whoosh', 'impact', 'riser', 'ambient'],
      storytelling: ['ambient', 'riser', 'impact', 'foley_subtle'],
      viral_social: ['whoosh', 'impact', 'ui_click', 'riser'],
      animated_entertainment: ['whoosh', 'impact', 'foley_subtle'],
      tech_futuristic: ['ui_click', 'whoosh', 'riser', 'ambient'],
      travel_nature: ['ambient', 'foley_subtle', 'whoosh'],
      educational: ['ui_click', 'whoosh'],
      commercial_product: ['whoosh', 'riser', 'foley_subtle'],
      motivational: ['riser', 'impact', 'whoosh'],
      corporate_pro: ['ui_click', 'whoosh'],
      default: ['whoosh', 'ambient'],
      ...(GLOBAL_SFX_DEFAULTS.categoriesByPreset || {})
    },
    priorityRule:
      GLOBAL_SFX_DEFAULTS.priorityRule ||
      'voice_first_sfx_accent_music_ducked'
  }
};

function mergeDurationProfiles(localProfiles, globalProfiles) {
  if (!globalProfiles || typeof globalProfiles !== 'object') {
    return { ...localProfiles };
  }

  const merged = { ...localProfiles };
  for (const [key, entry] of Object.entries(globalProfiles)) {
    if (!entry || typeof entry !== 'object') continue;
    const current = merged[key] || {};
    merged[key] = {
      ...current,
      ...entry,
      recommendedScenes: {
        ...(current.recommendedScenes || {}),
        ...(entry.recommendedScenes || {})
      },
      sceneSplitRatios: {
        ...(current.sceneSplitRatios || {}),
        ...(entry.sceneSplitRatios || {})
      }
    };
  }
  return merged;
}

const LOCAL_DURATION_SCRIPT_PROFILES = {
  30: {
    durationSeconds: 30,
    recommendedScenes: { min: 4, max: 5, target: 5 },
    wordsPerMinuteTarget: VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
    maxTotalWords: 78,
    minTotalWords: 55,
    endingBufferSeconds: VOICE_AND_SCRIPT_DEFAULTS.defaultEndingBufferSeconds,
    maxSfxCues: 2,
    sceneSplitRatios: { hook: 0.2, body: 0.65, cta: 0.15 }
  },
  60: {
    durationSeconds: 60,
    recommendedScenes: { min: 6, max: 8, target: 7 },
    wordsPerMinuteTarget: VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
    maxTotalWords: 155,
    minTotalWords: 115,
    endingBufferSeconds: VOICE_AND_SCRIPT_DEFAULTS.defaultEndingBufferSeconds,
    maxSfxCues: 4,
    sceneSplitRatios: { hook: 0.15, body: 0.72, cta: 0.13 }
  },
  90: {
    durationSeconds: 90,
    recommendedScenes: { min: 8, max: 12, target: 10 },
    wordsPerMinuteTarget: VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
    maxTotalWords: 230,
    minTotalWords: 175,
    endingBufferSeconds: 2.0,
    maxSfxCues: 6,
    sceneSplitRatios: { hook: 0.12, body: 0.76, cta: 0.12 }
  }
};

const DURATION_SCRIPT_PROFILES = mergeDurationProfiles(
  LOCAL_DURATION_SCRIPT_PROFILES,
  GLOBALS?.DURATION_SCRIPT_PROFILES
);

const AUDIO_MIX_DEFAULTS = {
  fadeInSeconds: VOICE_AND_SCRIPT_DEFAULTS.audioMix.fadeInSeconds,
  fadeOutSeconds: VOICE_AND_SCRIPT_DEFAULTS.audioMix.fadeOutSeconds,
  duckingEnabled: VOICE_AND_SCRIPT_DEFAULTS.audioMix.duckingEnabled,
  duckedVolumeRatio: VOICE_AND_SCRIPT_DEFAULTS.audioMix.duckedVolumeRatio,
  voiceNormalizationLufs:
    VOICE_AND_SCRIPT_DEFAULTS.audioMix.voiceNormalizationLufs
};

const SFX_CONFIG_DEFAULTS = {
  allowedCategories: VOICE_AND_SCRIPT_DEFAULTS.sfx.allowedCategories,
  allowedTimings: VOICE_AND_SCRIPT_DEFAULTS.sfx.allowedTimings,
  defaultGain: VOICE_AND_SCRIPT_DEFAULTS.sfx.defaultGain,
  minGain: VOICE_AND_SCRIPT_DEFAULTS.sfx.minGain,
  maxGain: VOICE_AND_SCRIPT_DEFAULTS.sfx.maxGain,
  enabledMediaModes: VOICE_AND_SCRIPT_DEFAULTS.sfx.enabledMediaModes,
  disabledPresets: VOICE_AND_SCRIPT_DEFAULTS.sfx.disabledPresets,
  categoriesByPreset: VOICE_AND_SCRIPT_DEFAULTS.sfx.categoriesByPreset
};

function getSafetyLimit(limitKey, fallbackCfg) {
  const limit = SAFETY_LIMITS?.[limitKey];
  return {
    min: limit?.min ?? fallbackCfg.min,
    max: limit?.max ?? fallbackCfg.max,
    defaultValue: limit?.defaultValue ?? fallbackCfg.defaultValue
  };
}

function normalizeLanguage(rawLang = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage) {
  const normalized = String(rawLang || VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage)
    .trim()
    .toLowerCase();
  return normalized.startsWith(VOICE_AND_SCRIPT_DEFAULTS.spanishPrefix)
    ? VOICE_AND_SCRIPT_DEFAULTS.spanishPrefix
    : VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage;
}

function resolveVoiceEntry({
  voiceKey,
  voiceId,
  language = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage,
  userPlan = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey
} = {}) {
  const lang = normalizeLanguage(language);
  const policies = PLAN_POLICIES || {};
  const policy =
    policies[userPlan] ||
    policies[VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey] ||
    {};
  const allowPro = Boolean(policy.allowProVoices);
  const catalog = VOICE_CATALOG || {};
  const voicesByLang = STUDIO_LITE_VOICES_BY_LANG || {};

  let entry = null;

  if (
    voiceKey &&
    typeof voiceKey === 'string' &&
    Object.prototype.hasOwnProperty.call(catalog, voiceKey)
  ) {
    entry = catalog[voiceKey];
  } else if (voiceId && typeof voiceId === 'string') {
    entry = Object.values(catalog).find((v) => v && v.id === voiceId) || null;
  }

  if (
    !entry ||
    entry.language !== lang ||
    (entry.tier === 'pro' && !allowPro)
  ) {
    const allowedKeys = (voicesByLang[lang] || []).filter((k) => {
      const candidate = catalog[k];
      return candidate && (candidate.tier === 'free' || allowPro);
    });
    const fallbackKey =
      allowedKeys[0] ||
      VOICE_AND_SCRIPT_DEFAULTS.fallbackVoicesByLang[lang] ||
      VOICE_AND_SCRIPT_DEFAULTS.fallbackVoicesByLang.en;
    entry = catalog[fallbackKey] || Object.values(catalog)[0] || {};
  }

  return {
    key: entry.name || voiceKey || null,
    id: entry.id || voiceId || null,
    voiceName: entry.voiceName || entry.name || null,
    language: entry.language || lang,
    profile: entry.profile || null,
    tier: entry.tier || 'free',
    accent: entry.accent || null
  };
}

function resolveDurationProfile(
  rawDurationSec = VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds,
  userPlan = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey
) {
  const policies = PLAN_POLICIES || {};
  const policy =
    policies[userPlan] ||
    policies[VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey] ||
    {};
  const fallbackDuration = VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds;
  const allowed =
    Array.isArray(policy.allowedDurationsSec) &&
    policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec
      : [fallbackDuration];
  const requested =
    Number(rawDurationSec) || policy.defaultDurationSeconds || fallbackDuration;
  const chosenDuration = allowed.includes(requested)
    ? requested
    : allowed[allowed.length - 1] || fallbackDuration;

  if (DURATION_SCRIPT_PROFILES[chosenDuration]) {
    return DURATION_SCRIPT_PROFILES[chosenDuration];
  }

  const profileKeys = Object.keys(DURATION_SCRIPT_PROFILES)
    .map(Number)
    .sort((a, b) => a - b);
  const nearestKey =
    profileKeys.find((sec) => sec >= chosenDuration) ||
    profileKeys[profileKeys.length - 1];

  return (
    DURATION_SCRIPT_PROFILES[nearestKey] || {
      durationSeconds: chosenDuration,
      recommendedScenes: { min: 4, max: 5, target: 5 },
      wordsPerMinuteTarget:
        VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget,
      maxTotalWords: Math.max(
        1,
        Math.round(
          (chosenDuration / 60) *
            VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget *
            1.05
        )
      ),
      minTotalWords: Math.max(
        1,
        Math.round(
          (chosenDuration / 60) *
            VOICE_AND_SCRIPT_DEFAULTS.defaultWordsPerMinuteTarget *
            0.75
        )
      ),
      endingBufferSeconds:
        VOICE_AND_SCRIPT_DEFAULTS.defaultEndingBufferSeconds,
      maxSfxCues: VOICE_AND_SCRIPT_DEFAULTS.defaultMaxSfxCues,
      sceneSplitRatios: { ...VOICE_AND_SCRIPT_DEFAULTS.defaultSceneSplitRatios }
    }
  );
}

function resolveSfxDirective({
  presetKey = VOICE_AND_SCRIPT_DEFAULTS.defaultPresetKey,
  mediaModeKey = VOICE_AND_SCRIPT_DEFAULTS.defaultMediaModeKey,
  durationProfile = resolveDurationProfile(),
  overrides = {}
} = {}) {
  const cfg = {
    ...SFX_CONFIG_DEFAULTS,
    ...(overrides || {})
  };

  const presetDisabled = (cfg.disabledPresets || []).includes(presetKey);
  const modeEnabled = (cfg.enabledMediaModes || []).includes(mediaModeKey);
  const enabled =
    typeof overrides?.enabled === 'boolean'
      ? overrides.enabled
      : !presetDisabled && modeEnabled;

  const preferredCategories =
    cfg.categoriesByPreset?.[presetKey] ||
    cfg.categoriesByPreset?.[VOICE_AND_SCRIPT_DEFAULTS.defaultPresetKey] ||
    cfg.allowedCategories;

  return {
    enabled,
    maxCuesPerVideo: enabled
      ? (overrides?.maxCuesPerVideo ??
        durationProfile.maxSfxCues ??
        VOICE_AND_SCRIPT_DEFAULTS.defaultMaxSfxCues)
      : 0,
    preferredCategories,
    allowedTimings: cfg.allowedTimings,
    defaultGain: clampNumber(
      cfg.defaultGain,
      cfg.minGain,
      cfg.maxGain,
      VOICE_AND_SCRIPT_DEFAULTS.sfx.defaultGain
    ),
    minGain: cfg.minGain,
    maxGain: cfg.maxGain,
    priorityRule: VOICE_AND_SCRIPT_DEFAULTS.sfx.priorityRule
  };
}

function resolveVoiceAndScriptParams({
  language = VOICE_AND_SCRIPT_DEFAULTS.defaultLanguage,
  userPlan = VOICE_AND_SCRIPT_DEFAULTS.defaultPlanKey,
  preset = VOICE_AND_SCRIPT_DEFAULTS.defaultPresetKey,
  rawVariant = null,
  voiceKey = null,
  voiceId = null,
  explicitModelId = null,
  durationSec = VOICE_AND_SCRIPT_DEFAULTS.defaultDurationSeconds,
  mode = VOICE_AND_SCRIPT_DEFAULTS.defaultMode,
  mediaModeKey = VOICE_AND_SCRIPT_DEFAULTS.defaultMediaModeKey,
  overrides = {}
} = {}) {
  const lang = normalizeLanguage(language);
  const presetCfg = resolvePresetParams(preset, { rawVariant });
  const voiceMeta = resolveVoiceEntry({
    voiceKey,
    voiceId,
    language: lang,
    userPlan
  });

  const modelId = resolveVoiceModelId({
    explicitModelId,
    preset: presetCfg.key,
    userPlan
  });
  const supportsTags = modelSupportsAudioTags(modelId);

  const baseVoice = presetCfg.voice?.settings || {};
  const modifiers = presetCfg.voice?.modifiers || {};
  const voiceOverridesMap = VOICE_PRESET_OVERRIDES || {};
  const perVoiceOverride =
    voiceOverridesMap[voiceMeta.key]?.[presetCfg.activeVariant] ||
    voiceOverridesMap[voiceMeta.key]?.[presetCfg.key] ||
    {};
  const adminVoiceOverride = overrides?.voice || {};

  const speedLimit = getSafetyLimit(
    'voiceSpeed',
    VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.speed
  );
  const stabilityLimit = getSafetyLimit(
    'voiceStability',
    VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.stability
  );
  const styleLimit = getSafetyLimit(
    'voiceStyle',
    VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.style
  );
  const similarityLimit = getSafetyLimit(
    'voiceSimilarity',
    VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.similarity_boost
  );
  const bufferLimit = getSafetyLimit(
    'endingBufferSeconds',
    VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.endingBufferSeconds
  );

  const rawSpeed =
    perVoiceOverride.speed ??
    Number(baseVoice.speed ?? speedLimit.defaultValue) +
      Number(modifiers.speedDelta || 0);
  const rawStability =
    perVoiceOverride.stability ??
    Number(baseVoice.stability ?? stabilityLimit.defaultValue) +
      Number(modifiers.stabilityDelta || 0);
  const rawStyle =
    perVoiceOverride.style ??
    Number(baseVoice.style ?? styleLimit.defaultValue) +
      Number(modifiers.styleDelta || 0);
  const rawSimilarity =
    perVoiceOverride.similarity_boost ??
    baseVoice.similarity_boost ??
    similarityLimit.defaultValue;

  const finalSettings = {
    speed: clampNumber(
      adminVoiceOverride.speed ?? rawSpeed,
      speedLimit.min,
      speedLimit.max,
      speedLimit.defaultValue
    ),
    stability: clampNumber(
      adminVoiceOverride.stability ?? rawStability,
      stabilityLimit.min,
      stabilityLimit.max,
      stabilityLimit.defaultValue
    ),
    style: clampNumber(
      adminVoiceOverride.style ?? rawStyle,
      styleLimit.min,
      styleLimit.max,
      styleLimit.defaultValue
    ),
    similarity_boost: clampNumber(
      adminVoiceOverride.similarity_boost ?? rawSimilarity,
      similarityLimit.min,
      similarityLimit.max,
      similarityLimit.defaultValue
    ),
    use_speaker_boost:
      adminVoiceOverride.use_speaker_boost ??
      baseVoice.use_speaker_boost ??
      VOICE_AND_SCRIPT_DEFAULTS.voiceSettingsFallback.useSpeakerBoost
  };

  const durationProfile = resolveDurationProfile(durationSec, userPlan);
  const endingBufferSeconds = clampNumber(
    overrides?.endingBufferSeconds ?? durationProfile.endingBufferSeconds,
    bufferLimit.min,
    bufferLimit.max,
    bufferLimit.defaultValue
  );

  const audioMix = {
    ...AUDIO_MIX_DEFAULTS,
    fadeOutSeconds:
      presetCfg.musicDirective?.fadeOutSeconds ?? AUDIO_MIX_DEFAULTS.fadeOutSeconds,
    duckingEnabled:
      presetCfg.musicDirective?.duckingEnabled ??
      AUDIO_MIX_DEFAULTS.duckingEnabled,
    baseMusicVolume:
      presetCfg.musicDirective?.baseVolume ??
      VOICE_AND_SCRIPT_DEFAULTS.audioMix.baseMusicVolume,
    ...(overrides?.audioMix || {})
  };

  const sfxDirective = resolveSfxDirective({
    presetKey: presetCfg.key,
    mediaModeKey,
    durationProfile,
    overrides: overrides?.sfx
  });

  const scriptDirective = presetCfg.scriptDirective || {};

  return {
    language: lang,
    mode:
      mode === VOICE_AND_SCRIPT_DEFAULTS.scriptMode
        ? VOICE_AND_SCRIPT_DEFAULTS.scriptMode
        : VOICE_AND_SCRIPT_DEFAULTS.defaultMode,
    voice: {
      ...voiceMeta,
      modelId,
      supportsAudioTags: supportsTags,
      settings: finalSettings,
      tags: supportsTags ? presetCfg.voice?.tags || {} : null
    },
    script: {
      ...durationProfile,
      endingBufferSeconds,
      tone: scriptDirective.tone,
      pacing: scriptDirective.pacing,
      hookStyle: scriptDirective.hookStyle,
      ctaStyle: scriptDirective.ctaStyle,
      keepCleanVoiceoverText: VOICE_AND_SCRIPT_DEFAULTS.keepCleanVoiceoverText,
      includeSpokenTextWithTags: supportsTags
    },
    audioMix,
    sfxDirective
  };
}

module.exports = {
  DURATION_SCRIPT_PROFILES,
  AUDIO_MIX_DEFAULTS,
  SFX_CONFIG_DEFAULTS,
  resolveVoiceEntry,
  resolveDurationProfile,
  resolveSfxDirective,
  resolveVoiceAndScriptParams
};
