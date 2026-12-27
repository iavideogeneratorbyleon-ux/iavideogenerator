// server/config/params/pipelineRegistry.js
const {
  PIPELINE_DEFAULTS: GLOBAL_PIPELINE_DEFAULTS,
  ALL_MEDIA_MODES,
  MEDIA_MODE_ALIASES,
  VISUAL_STYLES,
  VISUAL_STYLE_ALIASES,
  PLAN_POLICIES,
  PLAN_PRESET_POLICIES,
  PRESETS,
  PRESET_VARIANTS,
  AI_MODELS,
  SAFETY_LIMITS,
  resolveAiModelId,
  resolvePresetKey
} = require('../globals');
const {
  clampNumber,
  normalizeKey,
  normalizeMediaMode: normalizeSharedMediaMode,
  getAspectDimensions
} = require('../../utils/sharedHelpers');
const { getAllowedPresetsForProduct } = require('./presetParams');

const PIPELINE_DEFAULTS = {
  defaultPlanKey: GLOBAL_PIPELINE_DEFAULTS?.defaultPlanKey || 'free_trial',
  defaultProduct: GLOBAL_PIPELINE_DEFAULTS?.defaultProduct || 'studio_lite',
  defaultPreset: GLOBAL_PIPELINE_DEFAULTS?.defaultPreset || 'default',
  defaultAspectRatio:
    GLOBAL_PIPELINE_DEFAULTS?.defaultAspectRatio || '9:16',
  defaultResolution:
    GLOBAL_PIPELINE_DEFAULTS?.defaultResolution || '720p',
  defaultVisualStyle:
    GLOBAL_PIPELINE_DEFAULTS?.defaultVisualStyle || 'minimalist_flat',
  fallbackVisualStyle:
    GLOBAL_PIPELINE_DEFAULTS?.fallbackVisualStyle || 'realistic',
  defaultMediaMode:
    GLOBAL_PIPELINE_DEFAULTS?.defaultMediaMode || 'static_only',
  fallbackMediaMode:
    GLOBAL_PIPELINE_DEFAULTS?.fallbackMediaMode || 'static_only',
  defaultDurationSeconds:
    GLOBAL_PIPELINE_DEFAULTS?.defaultDurationSeconds ?? 30,
  defaultMaxDurationSeconds:
    GLOBAL_PIPELINE_DEFAULTS?.defaultMaxDurationSeconds ?? 30,
  defaultSceneRange:
    GLOBAL_PIPELINE_DEFAULTS?.defaultSceneRange || '4 to 5',
  defaultMaxMotionImagesPerVideo:
    GLOBAL_PIPELINE_DEFAULTS?.defaultMaxMotionImagesPerVideo ?? 0,
  allowedAspectRatios: Array.isArray(
    GLOBAL_PIPELINE_DEFAULTS?.allowedAspectRatios
  )
    ? [...GLOBAL_PIPELINE_DEFAULTS.allowedAspectRatios]
    : ['16:9', '9:16', '1:1'],
  allowedResolutions: Array.isArray(
    GLOBAL_PIPELINE_DEFAULTS?.allowedResolutions
  )
    ? [...GLOBAL_PIPELINE_DEFAULTS.allowedResolutions]
    : ['720p', '1080p'],
  allowedMediaModes: Array.isArray(
    GLOBAL_PIPELINE_DEFAULTS?.allowedMediaModes
  )
    ? [...GLOBAL_PIPELINE_DEFAULTS.allowedMediaModes]
    : [
        ...(ALL_MEDIA_MODES || [
          'static_only',
          'motion_image',
          'mixed',
          'video_clip'
        ])
      ],
  allowedSceneRoles: Array.isArray(
    GLOBAL_PIPELINE_DEFAULTS?.allowedSceneRoles
  )
    ? [...GLOBAL_PIPELINE_DEFAULTS.allowedSceneRoles]
    : ['hook', 'body', 'cta'],
  endingBuffer: {
    min:
      GLOBAL_PIPELINE_DEFAULTS?.endingBuffer?.min ??
      SAFETY_LIMITS?.endingBufferSeconds?.min ??
      0,
    max:
      GLOBAL_PIPELINE_DEFAULTS?.endingBuffer?.max ??
      SAFETY_LIMITS?.endingBufferSeconds?.max ??
      10,
    fallback:
      GLOBAL_PIPELINE_DEFAULTS?.endingBuffer?.fallback ??
      SAFETY_LIMITS?.endingBufferSeconds?.defaultValue ??
      2,
    decimals: GLOBAL_PIPELINE_DEFAULTS?.endingBuffer?.decimals ?? 2
  },
  defaultLanguage: GLOBAL_PIPELINE_DEFAULTS?.defaultLanguage || 'es',
  defaultPacing: GLOBAL_PIPELINE_DEFAULTS?.defaultPacing || 'balanced',
  defaultTone: GLOBAL_PIPELINE_DEFAULTS?.defaultTone || 'engaging',
  sfxDirective: {
    ...(GLOBAL_PIPELINE_DEFAULTS?.sfxDirective || {})
  }
};

const ALLOWED_ASPECT_MAP = Object.fromEntries(
  PIPELINE_DEFAULTS.allowedAspectRatios.map((r) => [r, r])
);
const ALLOWED_RESOLUTION_MAP = Object.fromEntries(
  PIPELINE_DEFAULTS.allowedResolutions.map((r) => [r, r])
);
const ALLOWED_SCENE_ROLE_MAP = Object.fromEntries(
  PIPELINE_DEFAULTS.allowedSceneRoles.map((r) => [r, r])
);

function normalizeVariantKeyRegistry(rawVariant) {
  if (!rawVariant || typeof rawVariant !== 'string') return null;
  const cleaned = rawVariant
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return null;
  const variants = PRESET_VARIANTS || {};
  if (Object.prototype.hasOwnProperty.call(variants, cleaned)) {
    return variants[cleaned]?.key || cleaned;
  }
  const underscored = cleaned.replace(/-/g, '_');
  if (Object.prototype.hasOwnProperty.call(variants, underscored)) {
    return variants[underscored]?.key || underscored;
  }
  return underscored;
}

function getPlanPolicy(planKey = PIPELINE_DEFAULTS.defaultPlanKey) {
  const normalized = normalizeKey(
    planKey,
    {},
    PLAN_POLICIES || {},
    PIPELINE_DEFAULTS.defaultPlanKey
  );
  return {
    planKey: normalized,
    policy: PLAN_POLICIES?.[normalized] || {}
  };
}

function normalizeAspectRatio(
  rawRatio = PIPELINE_DEFAULTS.defaultAspectRatio,
  fallback = PIPELINE_DEFAULTS.defaultAspectRatio
) {
  const safeFallback = ALLOWED_ASPECT_MAP[fallback]
    ? fallback
    : PIPELINE_DEFAULTS.defaultAspectRatio;
  return normalizeKey(rawRatio, {}, ALLOWED_ASPECT_MAP, safeFallback);
}

function normalizeResolution(
  rawRes = PIPELINE_DEFAULTS.defaultResolution,
  fallback = PIPELINE_DEFAULTS.defaultResolution
) {
  const safeFallback = ALLOWED_RESOLUTION_MAP[fallback]
    ? fallback
    : PIPELINE_DEFAULTS.defaultResolution;
  return normalizeKey(rawRes, {}, ALLOWED_RESOLUTION_MAP, safeFallback);
}

function resolveDimensions(aspectRatio, resolution) {
  const normalizedRatio = normalizeAspectRatio(aspectRatio);
  const normalizedRes = normalizeResolution(resolution);
  return getAspectDimensions(normalizedRatio, normalizedRes);
}

function normalizeMediaMode(
  rawMode = PIPELINE_DEFAULTS.defaultMediaMode,
  fallback = PIPELINE_DEFAULTS.fallbackMediaMode
) {
  const safeFallback = PIPELINE_DEFAULTS.allowedMediaModes.includes(fallback)
    ? fallback
    : PIPELINE_DEFAULTS.defaultMediaMode;
  const normalized = normalizeSharedMediaMode(rawMode, safeFallback);
  if (PIPELINE_DEFAULTS.allowedMediaModes.includes(normalized)) {
    return normalized;
  }
  const aliasMatch =
    MEDIA_MODE_ALIASES?.[
      String(rawMode || '')
        .trim()
        .toLowerCase()
    ];
  if (aliasMatch && PIPELINE_DEFAULTS.allowedMediaModes.includes(aliasMatch)) {
    return aliasMatch;
  }
  return safeFallback;
}

function normalizeVisualStyle(
  rawStyle = PIPELINE_DEFAULTS.defaultVisualStyle,
  fallback = PIPELINE_DEFAULTS.fallbackVisualStyle
) {
  return normalizeKey(
    rawStyle,
    VISUAL_STYLE_ALIASES || {},
    VISUAL_STYLES || {},
    fallback
  );
}

function normalizeSceneRole(rawRole = 'body') {
  return normalizeKey(rawRole, {}, ALLOWED_SCENE_ROLE_MAP, 'body');
}

function resolveSceneMediaType(
  mediaModeCfg = {},
  role = 'body',
  explicitSceneMediaType = null
) {
  const rawMode =
    typeof mediaModeCfg === 'string'
      ? mediaModeCfg
      : mediaModeCfg?.key ||
        mediaModeCfg?.mode ||
        PIPELINE_DEFAULTS.defaultMediaMode;
  const modeKey = normalizeMediaMode(rawMode, PIPELINE_DEFAULTS.defaultMediaMode);
  const sceneRole = normalizeSceneRole(role);

  if (modeKey === 'video_clip') {
    return 'video_clip';
  }

  if (modeKey === 'static_only') {
    return 'static_image';
  }

  const normalizedExplicit = String(explicitSceneMediaType || '')
    .trim()
    .toLowerCase();
  if (
    normalizedExplicit === 'video_clip' ||
    normalizedExplicit === 'motion_image' ||
    normalizedExplicit === 'static_image'
  ) {
    return normalizedExplicit;
  }

  if (modeKey === 'motion_image') {
    return sceneRole === 'hook' ? 'motion_image' : 'static_image';
  }

  if (modeKey === 'mixed') {
    return sceneRole === 'hook' ? 'motion_image' : 'static_image';
  }

  return 'static_image';
}

function normalizeEndingBufferSeconds(
  rawBuffer = PIPELINE_DEFAULTS.endingBuffer.fallback
) {
  const cfg = PIPELINE_DEFAULTS.endingBuffer;
  return clampNumber(rawBuffer, cfg.min, cfg.max, cfg.decimals);
}

function resolveModelRegistry({ preset, userPlan } = {}) {
  const normalizedPreset = resolvePresetKey(
    preset || PIPELINE_DEFAULTS.defaultPreset
  );
  const { planKey } = getPlanPolicy(userPlan);

  return {
    llm:
      resolveAiModelId('llm', { preset: normalizedPreset, userPlan: planKey }) ||
      AI_MODELS?.llm?.defaultModelId,
    tts:
      resolveAiModelId('tts', { preset: normalizedPreset, userPlan: planKey }) ||
      AI_MODELS?.tts?.defaultModelId,
    stt:
      resolveAiModelId('stt', { preset: normalizedPreset, userPlan: planKey }) ||
      AI_MODELS?.stt?.defaultModelId,
    image:
      resolveAiModelId('image', {
        preset: normalizedPreset,
        userPlan: planKey
      }) || AI_MODELS?.image?.defaultModelId,
    motion:
      resolveAiModelId('motion', {
        preset: normalizedPreset,
        userPlan: planKey
      }) || AI_MODELS?.motion?.defaultModelId,
    videoClip:
      resolveAiModelId('videoClip', {
        preset: normalizedPreset,
        userPlan: planKey
      }) || AI_MODELS?.videoClip?.defaultModelId
  };
}

function getPipelineCapabilities(
  planKey = PIPELINE_DEFAULTS.defaultPlanKey,
  product = PIPELINE_DEFAULTS.defaultProduct
) {
  const { planKey: normalizedPlan, policy } = getPlanPolicy(planKey);
  const presetPolicy = PLAN_PRESET_POLICIES?.[normalizedPlan] || {};
  const defaultRatio = normalizeAspectRatio(
    policy.defaultAspectRatio || PIPELINE_DEFAULTS.defaultAspectRatio
  );
  const defaultRes = normalizeResolution(
    policy.defaultResolution || PIPELINE_DEFAULTS.defaultResolution
  );
  const defaultMode = normalizeMediaMode(
    policy.defaultMediaMode || PIPELINE_DEFAULTS.defaultMediaMode
  );
  const defaultStyle = normalizeVisualStyle(
    policy.defaultVisualStyle || PIPELINE_DEFAULTS.defaultVisualStyle
  );

  const allowedRatios =
    Array.isArray(policy.allowedAspectRatios) &&
    policy.allowedAspectRatios.length > 0
      ? policy.allowedAspectRatios.map((r) =>
          normalizeAspectRatio(r, defaultRatio)
        )
      : [defaultRatio];

  const allowedResolutions =
    Array.isArray(policy.allowedResolutions) &&
    policy.allowedResolutions.length > 0
      ? policy.allowedResolutions.map((r) => normalizeResolution(r, defaultRes))
      : [defaultRes];

  const allowedMediaModes =
    policy.allowedMediaModes === 'all'
      ? [...PIPELINE_DEFAULTS.allowedMediaModes]
      : Array.isArray(policy.allowedMediaModes) &&
          policy.allowedMediaModes.length > 0
        ? policy.allowedMediaModes.map((m) => normalizeMediaMode(m, defaultMode))
        : [defaultMode];

  const allowedDurations =
    Array.isArray(policy.allowedDurationsSec) &&
    policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec.map((d) => Number(d)).filter(Number.isFinite)
      : [PIPELINE_DEFAULTS.defaultDurationSeconds];

  const presetPolicyKeys = getAllowedPresetsForProduct(policy.allowedPresets, product);
  const allowedPresets =
    presetPolicyKeys === 'all'
      ? Object.keys(PRESETS || {})
      : Array.isArray(presetPolicyKeys) && presetPolicyKeys.length > 0
        ? presetPolicyKeys.map((p) => resolvePresetKey(p))
        : [PIPELINE_DEFAULTS.defaultPreset];

  const allVariantKeys = Object.keys(PRESET_VARIANTS || {});
  const allowedPresetVariants =
    policy.allowedPresetVariants === 'none'
      ? []
      : policy.allowedPresetVariants === 'all' || presetPolicy.allowAllVariants
        ? allVariantKeys
        : Array.isArray(presetPolicy.allowedVariants)
          ? presetPolicy.allowedVariants
              .map(normalizeVariantKeyRegistry)
              .filter(Boolean)
          : [];

  return {
    planKey: normalizedPlan,
    product: product || PIPELINE_DEFAULTS.defaultProduct,
    defaultAspectRatio: defaultRatio,
    defaultResolution: defaultRes,
    defaultMediaMode: defaultMode,
    defaultVisualStyle: defaultStyle,
    defaultDurationSeconds:
      Number(policy.defaultDurationSeconds) ||
      PIPELINE_DEFAULTS.defaultDurationSeconds,
    maxDurationSeconds:
      Number(policy.maxDurationSeconds) ||
      PIPELINE_DEFAULTS.defaultMaxDurationSeconds,
    sceneRange: policy.sceneRange || PIPELINE_DEFAULTS.defaultSceneRange,
    maxMotionImagesPerVideo:
      policy.maxMotionImagesPerVideo !== undefined
        ? policy.maxMotionImagesPerVideo
        : PIPELINE_DEFAULTS.defaultMaxMotionImagesPerVideo,
    allowCustomOverrides: Boolean(policy.allowCustomOverrides),
    allowCustomScript: Boolean(policy.allowCustomScript),
    allowProVoices: Boolean(policy.allowProVoices),
    watermarkRequired: Boolean(policy.watermarkRequired),
    allowedPresets,
    allowedPresetVariants,
    allowedAspectRatios: allowedRatios,
    allowedResolutions,
    allowedMediaModes,
    allowedDurationsSeconds: allowedDurations,
    models: resolveModelRegistry({ userPlan: normalizedPlan })
  };
}

module.exports = {
  PIPELINE_DEFAULTS,
  getPlanPolicy,
  normalizeAspectRatio,
  normalizeResolution,
  resolveDimensions,
  normalizeMediaMode,
  normalizeVisualStyle,
  normalizeSceneRole,
  resolveSceneMediaType,
  normalizeEndingBufferSeconds,
  resolveModelRegistry,
  getPipelineCapabilities
};
