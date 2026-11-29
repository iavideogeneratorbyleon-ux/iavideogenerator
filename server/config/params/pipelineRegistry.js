// server/config/params/pipelineRegistry.js
const { GLOBALS, RENDER_DEFAULTS, PLAN_POLICIES } = require('../globals');
const { clampNumber, normalizeKey } = require('../../utils/sharedHelpers');
const { buildJobSettings } = require('./buildJobSettings');
const { resolveFormatParams } = require('./formatParams');

const GLOBAL_PIPELINE =
  GLOBALS && typeof GLOBALS.PIPELINE_DEFAULTS === 'object'
    ? GLOBALS.PIPELINE_DEFAULTS
    : {};
const GLOBAL_SFX =
  GLOBALS && typeof GLOBALS.SFX_DEFAULTS === 'object'
    ? GLOBALS.SFX_DEFAULTS
    : GLOBAL_PIPELINE.sfxDirective || {};

const ALLOWED_ASPECT_RATIOS =
  Array.isArray(GLOBAL_PIPELINE.allowedAspectRatios) &&
    GLOBAL_PIPELINE.allowedAspectRatios.length > 0
    ? GLOBAL_PIPELINE.allowedAspectRatios
    : ['16:9', '9:16', '1:1'];

const ALLOWED_RESOLUTIONS =
  Array.isArray(GLOBAL_PIPELINE.allowedResolutions) &&
    GLOBAL_PIPELINE.allowedResolutions.length > 0
    ? GLOBAL_PIPELINE.allowedResolutions
    : ['720p', '1080p', '4k'];

const ALLOWED_MEDIA_MODES =
  Array.isArray(GLOBAL_PIPELINE.allowedMediaModes) &&
    GLOBAL_PIPELINE.allowedMediaModes.length > 0
    ? GLOBAL_PIPELINE.allowedMediaModes
    : ['static_only', 'motion_image', 'motion_only', 'motion_images_only', 'hybrid_motion'];

const ALLOWED_SCENE_ROLES =
  Array.isArray(GLOBAL_PIPELINE.allowedSceneRoles) &&
    GLOBAL_PIPELINE.allowedSceneRoles.length > 0
    ? GLOBAL_PIPELINE.allowedSceneRoles
    : ['hook', 'body', 'cta'];

const PIPELINE_REGISTRY_DEFAULTS = {
  defaultPlanKey:
    GLOBAL_PIPELINE.defaultPlanKey ||
    (PLAN_POLICIES && Object.keys(PLAN_POLICIES)[0]) ||
    'free_trial',
  defaultProduct: GLOBAL_PIPELINE.defaultProduct || 'studio_lite',
  defaultPreset: GLOBAL_PIPELINE.defaultPreset || 'default',
  defaultAspectRatio:
    GLOBAL_PIPELINE.defaultAspectRatio ||
    RENDER_DEFAULTS?.defaultAspectRatio ||
    PLAN_POLICIES?.free_trial?.defaultAspectRatio ||
    '9:16',
  defaultResolution:
    GLOBAL_PIPELINE.defaultResolution ||
    RENDER_DEFAULTS?.defaultResolution ||
    '1080p',
  defaultVisualStyle: GLOBAL_PIPELINE.defaultVisualStyle || '3d_animation',
  fallbackVisualStyle: GLOBAL_PIPELINE.fallbackVisualStyle || 'realistic',
  defaultMediaMode: GLOBAL_PIPELINE.defaultMediaMode || 'motion_images_only',
  fallbackMediaMode: GLOBAL_PIPELINE.fallbackMediaMode || 'static_only',
  defaultDurationSeconds:
    GLOBAL_PIPELINE.defaultDurationSeconds ??
    PLAN_POLICIES?.free_trial?.defaultDurationSeconds ??
    30,
  defaultMaxDurationSeconds:
    GLOBAL_PIPELINE.defaultMaxDurationSeconds ??
    PLAN_POLICIES?.free_trial?.maxDurationSeconds ??
    30,
  defaultSceneRange:
    GLOBAL_PIPELINE.defaultSceneRange ||
    PLAN_POLICIES?.free_trial?.sceneRange ||
    '4 to 5',
  defaultMaxMotionImagesPerVideo:
    GLOBAL_PIPELINE.defaultMaxMotionImagesPerVideo ??
    PLAN_POLICIES?.free_trial?.maxMotionImagesPerVideo ??
    0,
  endingBuffer: {
    min: GLOBAL_PIPELINE.endingBuffer?.min ?? 0,
    max: GLOBAL_PIPELINE.endingBuffer?.max ?? 10,
    fallback: GLOBAL_PIPELINE.endingBuffer?.fallback ?? 2,
    decimals: GLOBAL_PIPELINE.endingBuffer?.decimals ?? 2
  },
  defaultLanguage: GLOBAL_PIPELINE.defaultLanguage || 'es',
  defaultPacing: GLOBAL_PIPELINE.defaultPacing || 'balanced',
  defaultTone: GLOBAL_PIPELINE.defaultTone || 'engaging',
  sfx: {
    enabled: GLOBAL_SFX.enabled ?? false,
    maxCuesPerVideo: GLOBAL_SFX.maxCuesPerVideo ?? 0,
    preferredCategories:
      Array.isArray(GLOBAL_SFX.preferredCategories) &&
        GLOBAL_SFX.preferredCategories.length > 0
        ? GLOBAL_SFX.preferredCategories
        : ['whoosh', 'ambient', 'impact'],
    allowedTimings:
      Array.isArray(GLOBAL_SFX.allowedTimings) &&
        GLOBAL_SFX.allowedTimings.length > 0
        ? GLOBAL_SFX.allowedTimings
        : ['on_enter', 'mid_scene', 'on_beat'],
    defaultGain: GLOBAL_SFX.defaultGain ?? 0.18,
    minGain: GLOBAL_SFX.minGain ?? 0.08,
    maxGain: GLOBAL_SFX.maxGain ?? 0.28
  }
};

const DEFAULT_VISUAL_STYLES = {
  '3d_animation': {
    key: '3d_animation',
    label: '3D Animation',
    allowTextInImage: false,
    promptAnchor:
      'Stylized 3D animated studio feature look, expressive stylized proportions, smooth matte and semi-matte surfaces, soft subsurface scattering, warm studio lighting, clean 3D character design, non-photorealistic animation',
    lightingAndTexture:
      'Soft key and fill lights, clean subsurface skin and fabric shading, crisp depth of field, stylized studio rendering'
  },
  realistic: {
    key: 'realistic',
    label: 'Realistic',
    allowTextInImage: false,
    promptAnchor:
      'Naturalistic camera framing, realistic lighting and surface textures, authentic depth of field',
    lightingAndTexture: 'Balanced natural lighting, realistic material detail'
  }
};

function getVisualStyleDefinition(rawStyle) {
  const normalizedKey = String(rawStyle || '').trim().toLowerCase();
  const globalStyles =
    GLOBALS && typeof GLOBALS.VISUAL_STYLES === 'object'
      ? GLOBALS.VISUAL_STYLES
      : {};

  if (
    normalizedKey &&
    Object.prototype.hasOwnProperty.call(globalStyles, normalizedKey)
  ) {
    const entry = globalStyles[normalizedKey];
    if (entry && typeof entry === 'object') {
      return { key: normalizedKey, ...entry };
    }
  }

  if (
    normalizedKey &&
    Object.prototype.hasOwnProperty.call(DEFAULT_VISUAL_STYLES, normalizedKey)
  ) {
    return { ...DEFAULT_VISUAL_STYLES[normalizedKey] };
  }

  return null;
}

function resolvePlanDefinition(rawPlan) {
  const policies =
    GLOBALS && typeof GLOBALS.PLAN_POLICIES === 'object'
      ? GLOBALS.PLAN_POLICIES
      : {};
  const fallback = {
    key: PIPELINE_REGISTRY_DEFAULTS.defaultPlanKey,
    allowedDurationsSec: [PIPELINE_REGISTRY_DEFAULTS.defaultDurationSeconds],
    maxDurationSeconds: PIPELINE_REGISTRY_DEFAULTS.defaultMaxDurationSeconds,
    defaultDurationSeconds: PIPELINE_REGISTRY_DEFAULTS.defaultDurationSeconds,
    sceneRange: PIPELINE_REGISTRY_DEFAULTS.defaultSceneRange,
    allowCustomScript: false,
    defaultAspectRatio: PIPELINE_REGISTRY_DEFAULTS.defaultAspectRatio,
    maxMotionImagesPerVideo: PIPELINE_REGISTRY_DEFAULTS.defaultMaxMotionImagesPerVideo
  };

  const planKey = normalizeKey(
    rawPlan,
    {},
    policies,
    PIPELINE_REGISTRY_DEFAULTS.defaultPlanKey
  );
  const policy = policies[planKey] || policies[fallback.key] || fallback;
  const allowedDurations =
    Array.isArray(policy.allowedDurationsSec) &&
      policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
      : [Number(policy.maxDurationSeconds) || fallback.maxDurationSeconds];

  const maxDurationSeconds =
    Number(policy.maxDurationSeconds) || Math.max(...allowedDurations);
  const defaultDurationSeconds =
    Number(policy.defaultDurationSeconds) ||
    allowedDurations[0] ||
    maxDurationSeconds;

  return {
    ...fallback,
    ...policy,
    key: planKey,
    allowedDurationsSec: allowedDurations,
    maxDurationSeconds,
    defaultDurationSeconds
  };
}

function resolveAspectRatio(
  rawRatio,
  fallbackRatio = PIPELINE_REGISTRY_DEFAULTS.defaultAspectRatio
) {
  const candidate = String(rawRatio || '').trim();
  if (ALLOWED_ASPECT_RATIOS.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_ASPECT_RATIOS.includes(fallbackRatio)
    ? fallbackRatio
    : PIPELINE_REGISTRY_DEFAULTS.defaultAspectRatio;
}

function resolveResolution(
  rawResolution,
  fallbackResolution = PIPELINE_REGISTRY_DEFAULTS.defaultResolution
) {
  const candidate = String(rawResolution || '').trim().toLowerCase();
  if (ALLOWED_RESOLUTIONS.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_RESOLUTIONS.includes(fallbackResolution)
    ? fallbackResolution
    : PIPELINE_REGISTRY_DEFAULTS.defaultResolution;
}

// In server/config/params/pipelineRegistry.js
const MEDIA_MODE_ALIASES = {
  motion_image: 'motion_only',
  motion_images_only: 'motion_only',
  hybrid_motion: 'mixed'
};

function normalizeMediaModeToken(rawMode) {
  const token = String(rawMode || '').trim().toLowerCase();
  return MEDIA_MODE_ALIASES[token] || token;
}

function normalizeMediaModeToken(rawMode) {
  const token = String(rawMode || '').trim().toLowerCase();
  if (token === 'motion_only' || token === 'motion_images_only') {
    return 'motion_image';
  }
  return token;
}

function resolveMediaMode(
  rawMediaMode,
  fallbackMode = PIPELINE_REGISTRY_DEFAULTS.fallbackMediaMode
) {
  const candidate = normalizeMediaModeToken(rawMediaMode);
  const normalizedAllowed = ALLOWED_MEDIA_MODES.map(normalizeMediaModeToken);
  if (normalizedAllowed.includes(candidate)) {
    return candidate;
  }
  const normalizedFallback = normalizeMediaModeToken(fallbackMode);
  return normalizedAllowed.includes(normalizedFallback)
    ? normalizedFallback
    : normalizeMediaModeToken(PIPELINE_REGISTRY_DEFAULTS.fallbackMediaMode);
}


function resolveSceneMediaType(
  mediaModeOrObj = {},
  role = 'body',
  requestedMediaType = null
) {
  const modeKey =
    typeof mediaModeOrObj === 'string'
      ? resolveMediaMode(mediaModeOrObj)
      : resolveMediaMode(mediaModeOrObj?.key || mediaModeOrObj?.mediaMode);

  const normalizedRole = ALLOWED_SCENE_ROLES.includes(
    String(role || '').toLowerCase()
  )
    ? String(role).toLowerCase()
    : 'body';

  const normalizedRequested = String(requestedMediaType || '')
    .trim()
    .toLowerCase();

  if (
    modeKey === 'motion_image' ||
    modeKey === 'motion_only' ||
    modeKey === 'motion_images_only'
  ) {
    return 'motion_image';
  }

  if (modeKey === 'motion_only' || modeKey === 'motion_images_only') {
    return 'motion_image';
  }

  if (modeKey === 'mixed' || modeKey === 'hybrid_motion') {
    if (
      normalizedRequested === 'static_image' ||
      normalizedRequested === 'motion_image'
    ) {
      return normalizedRequested;
    }
    return normalizedRole === 'hook' || normalizedRole === 'cta'
      ? 'motion_image'
      : 'static_image';
  }
}

function resolvePipelineParameters(rawInput = {}, adminOverrides = {}) {
  const src = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const overrides =
    adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};

  const meta = { ...(src.meta || {}), ...(overrides.meta || {}) };
  const userInputs = {
    ...(src.userInputs || {}),
    ...(overrides.userInputs || {})
  };
  const videoConfig = {
    ...(src.videoConfig || {}),
    ...(overrides.videoConfig || {})
  };
  const voiceConfig = {
    ...(src.voiceConfig || {}),
    ...(overrides.voiceConfig || {})
  };
  const orchestration = {
    ...(src.orchestration || {}),
    ...(overrides.orchestration || {})
  };

  const plan = resolvePlanDefinition(
    overrides.userPlan ||
    meta.userPlan ||
    userInputs.userPlan ||
    src.userPlan ||
    PIPELINE_REGISTRY_DEFAULTS.defaultPlanKey
  );

  const product = String(
    overrides.product ||
    meta.product ||
    userInputs.product ||
    src.product ||
    PIPELINE_REGISTRY_DEFAULTS.defaultProduct
  )
    .trim()
    .toLowerCase();

  const presetKey = normalizeKey(
    overrides.preset ||
    meta.preset ||
    userInputs.preset ||
    videoConfig.preset ||
    PIPELINE_REGISTRY_DEFAULTS.defaultPreset,
    (GLOBALS && GLOBALS.PRESET_ALIASES) || {},
    (GLOBALS && GLOBALS.BASE_PRESET_MODIFIERS) || {},
    PIPELINE_REGISTRY_DEFAULTS.defaultPreset
  );

  const presetVariant =
    overrides.presetVariant ||
    meta.presetVariant ||
    userInputs.presetVariant ||
    videoConfig.presetVariant ||
    null;

  const aspectRatio = resolveAspectRatio(
    overrides.aspectRatio ||
    videoConfig.aspectRatio ||
    userInputs.aspectRatio ||
    meta.aspectRatio ||
    src.aspectRatio,
    plan.defaultAspectRatio || PIPELINE_REGISTRY_DEFAULTS.defaultAspectRatio
  );

  const resolution = resolveResolution(
    overrides.resolution ||
    videoConfig.resolution ||
    userInputs.resolution ||
    meta.resolution ||
    src.resolution,
    PIPELINE_REGISTRY_DEFAULTS.defaultResolution
  );

  const formatParams = resolveFormatParams({ aspectRatio, resolution });
  const promptFraming = formatParams.promptFraming;

  const rawStyleKey =
    overrides.visualStyle ||
    videoConfig.visualStyle ||
    userInputs.visualStyle ||
    meta.visualStyle ||
    src.visualStyle ||
    PIPELINE_REGISTRY_DEFAULTS.defaultVisualStyle;

  const styleDef = getVisualStyleDefinition(rawStyleKey);
  const fallbackStyleDef =
    getVisualStyleDefinition(PIPELINE_REGISTRY_DEFAULTS.defaultVisualStyle) ||
    DEFAULT_VISUAL_STYLES['3d_animation'];

  const resolvedStyle = styleDef || {
    key: String(
      rawStyleKey || PIPELINE_REGISTRY_DEFAULTS.defaultVisualStyle
    )
      .trim()
      .toLowerCase(),
    label: String(
      rawStyleKey ||
      fallbackStyleDef.label ||
      PIPELINE_REGISTRY_DEFAULTS.defaultVisualStyle
    ),
    allowTextInImage: false,
    promptAnchor: fallbackStyleDef.promptAnchor
  };

  const mediaModeKey = resolveMediaMode(
    overrides.mediaMode ||
    videoConfig.mediaMode ||
    userInputs.mediaMode ||
    meta.mediaMode ||
    src.mediaMode ||
    PIPELINE_REGISTRY_DEFAULTS.defaultMediaMode
  );

  const requestedDurationRaw = Number(
    overrides.targetDurationSeconds ??
    meta.targetDurationSeconds ??
    userInputs.targetDurationSeconds ??
    videoConfig.durationSeconds
  );

  let targetDurationSeconds = plan.defaultDurationSeconds;
  if (Number.isFinite(requestedDurationRaw) && requestedDurationRaw > 0) {
    targetDurationSeconds = plan.allowedDurationsSec.includes(requestedDurationRaw)
      ? requestedDurationRaw
      : Math.min(requestedDurationRaw, plan.maxDurationSeconds);
  }

  const rawEndingBuffer =
    overrides.endingBufferSeconds ??
    orchestration.endingBufferSeconds ??
    userInputs.endingBufferSeconds;

  const endingBufferSeconds =
    typeof rawEndingBuffer === 'number'
      ? clampNumber(
        rawEndingBuffer,
        PIPELINE_REGISTRY_DEFAULTS.endingBuffer.min,
        PIPELINE_REGISTRY_DEFAULTS.endingBuffer.max,
        PIPELINE_REGISTRY_DEFAULTS.endingBuffer.decimals
      )
      : PIPELINE_REGISTRY_DEFAULTS.endingBuffer.fallback;

  const languageRaw = String(
    overrides.language ||
    userInputs.language ||
    meta.language ||
    videoConfig.language ||
    src.language ||
    PIPELINE_REGISTRY_DEFAULTS.defaultLanguage
  )
    .trim()
    .toLowerCase();
  const language = languageRaw.startsWith('en')
    ? 'en'
    : PIPELINE_REGISTRY_DEFAULTS.defaultLanguage;

  const sfxDirective = {
    enabled: Boolean(
      overrides.sfxEnabled ??
      meta.sfxEnabled ??
      userInputs.sfxEnabled ??
      videoConfig.sfxEnabled ??
      PIPELINE_REGISTRY_DEFAULTS.sfx.enabled
    ),
    maxCuesPerVideo: Number(
      overrides.maxSfxCues ??
      meta.maxSfxCues ??
      userInputs.maxSfxCues ??
      PIPELINE_REGISTRY_DEFAULTS.sfx.maxCuesPerVideo
    ),
    preferredCategories: PIPELINE_REGISTRY_DEFAULTS.sfx.preferredCategories,
    allowedTimings: PIPELINE_REGISTRY_DEFAULTS.sfx.allowedTimings,
    defaultGain: PIPELINE_REGISTRY_DEFAULTS.sfx.defaultGain,
    minGain: PIPELINE_REGISTRY_DEFAULTS.sfx.minGain,
    maxGain: PIPELINE_REGISTRY_DEFAULTS.sfx.maxGain
  };

  return {
    meta: {
      userPlan: plan.key,
      product
    },
    preset: {
      key: presetKey,
      activeVariant: presetVariant
    },
    format: {
      aspectRatio,
      resolution,
      promptFraming
    },
    visualFormat: {
      style: resolvedStyle,
      mediaMode: {
        key: mediaModeKey
      }
    },
    voiceAndScript: {
      language,
      script: {
        durationSeconds: targetDurationSeconds,
        maxDurationSeconds: plan.maxDurationSeconds,
        allowedDurationsSec: plan.allowedDurationsSec,
        endingBufferSeconds,
        pacing:
          overrides.pacing ||
          orchestration.pacing ||
          userInputs.pacing ||
          PIPELINE_REGISTRY_DEFAULTS.defaultPacing,
        tone:
          overrides.tone ||
          userInputs.tone ||
          PIPELINE_REGISTRY_DEFAULTS.defaultTone
      },
      voice: {
        modelId:
          overrides.voiceModelId ||
          voiceConfig.modelId ||
          meta.voiceModelId ||
          userInputs.voiceModelId ||
          null,
        id:
          overrides.voiceId ||
          voiceConfig.voiceId ||
          meta.voiceId ||
          userInputs.voiceId ||
          null,
        voiceName:
          overrides.voiceName ||
          voiceConfig.voiceName ||
          meta.voiceName ||
          userInputs.voiceName ||
          null,
        key:
          overrides.voiceSlot ||
          voiceConfig.voiceSlot ||
          meta.voice ||
          userInputs.voice ||
          null
      },
      sfxDirective
    }
  };
}

function isAllowedByPlan(planListOrWildcard, candidateKey) {
  if (!planListOrWildcard || planListOrWildcard === 'all') return true;
  if (planListOrWildcard === 'none') return false;
  if (!Array.isArray(planListOrWildcard)) return true;
  const normalized = String(candidateKey || '').trim().toLowerCase();
  return planListOrWildcard.some(
    (item) => String(item).trim().toLowerCase() === normalized
  );
}

function resolvePlanConstrainedFormat(rawInput, overrides, plan) {
  const src = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const ov = overrides && typeof overrides === 'object' ? overrides : {};
  const meta = { ...(src.meta || {}), ...(ov.meta || {}) };
  const userInputs = { ...(src.userInputs || {}), ...(ov.userInputs || {}) };
  const videoConfig = { ...(src.videoConfig || {}), ...(ov.videoConfig || {}) };

  const variantsMap = (GLOBALS && GLOBALS.PRESET_VARIANTS) || {};
  const categoriesMap = (GLOBALS && GLOBALS.PRESET_CATEGORIES) || {};
  const baseModifiersMap = (GLOBALS && GLOBALS.BASE_PRESET_MODIFIERS) || {};
  const aliasesMap = (GLOBALS && GLOBALS.PRESET_ALIASES) || {};

  const defaultPreset = PIPELINE_REGISTRY_DEFAULTS.defaultPreset;
  const fallbackStyleKey = PIPELINE_REGISTRY_DEFAULTS.fallbackVisualStyle;
  const fallbackMediaModeKey = PIPELINE_REGISTRY_DEFAULTS.fallbackMediaMode;

  const rawPresetCandidate =
    ov.preset ||
    meta.preset ||
    userInputs.preset ||
    videoConfig.preset ||
    defaultPreset;
  const rawVariantCandidate =
    ov.presetVariant ||
    meta.presetVariant ||
    userInputs.presetVariant ||
    videoConfig.presetVariant ||
    null;

  const normalizedPresetToken = normalizeKey(
    rawPresetCandidate,
    aliasesMap,
    { ...variantsMap, ...categoriesMap, ...baseModifiersMap },
    defaultPreset
  );

  const normalizedVariantToken = rawVariantCandidate
    ? normalizeKey(rawVariantCandidate, aliasesMap, variantsMap, null)
    : variantsMap[normalizedPresetToken]
      ? normalizedPresetToken
      : null;

  let matchedVariant = normalizedVariantToken
    ? variantsMap[normalizedVariantToken] || null
    : null;
  let activeVariantKey = matchedVariant ? normalizedVariantToken : null;

  let categoryKey =
    matchedVariant?.category ||
    (categoriesMap[normalizedPresetToken] ? normalizedPresetToken : null);

  if (categoryKey && !isAllowedByPlan(plan.allowedPresetCategories, categoryKey)) {
    categoryKey = null;
  }

  if (matchedVariant && !isAllowedByPlan(plan.allowedPresetVariants, activeVariantKey)) {
    matchedVariant = null;
    activeVariantKey = null;
  }

  let resolvedPresetKey = matchedVariant?.basePreset
    ? normalizeKey(
      matchedVariant.basePreset,
      aliasesMap,
      baseModifiersMap,
      defaultPreset
    )
    : categoriesMap[normalizedPresetToken]?.basePreset
      ? normalizeKey(
        categoriesMap[normalizedPresetToken].basePreset,
        aliasesMap,
        baseModifiersMap,
        defaultPreset
      )
      : normalizeKey(
        normalizedPresetToken,
        aliasesMap,
        baseModifiersMap,
        defaultPreset
      );

  if (!isAllowedByPlan(plan.allowedPresets, resolvedPresetKey)) {
    resolvedPresetKey =
      Array.isArray(plan.allowedPresets) && plan.allowedPresets.length > 0
        ? plan.allowedPresets[0]
        : defaultPreset;
    matchedVariant = null;
    activeVariantKey = null;
  }

  const explicitStyleRaw =
    ov.visualStyle ||
    videoConfig.visualStyle ||
    userInputs.visualStyle ||
    meta.visualStyle ||
    src.visualStyle ||
    null;

  const candidateStyleKey = String(
    explicitStyleRaw || matchedVariant?.visualStyle || fallbackStyleKey
  )
    .trim()
    .toLowerCase();

  let finalStyleKey = candidateStyleKey;
  if (!isAllowedByPlan(plan.allowedVisualStyles, finalStyleKey)) {
    finalStyleKey =
      Array.isArray(plan.allowedVisualStyles) &&
        plan.allowedVisualStyles.length > 0
        ? plan.allowedVisualStyles[0]
        : fallbackStyleKey;
  }

  const fallbackStyleDef =
    getVisualStyleDefinition(fallbackStyleKey) || DEFAULT_VISUAL_STYLES.realistic;
  const styleDef = getVisualStyleDefinition(finalStyleKey) || {
    key: finalStyleKey,
    label: finalStyleKey,
    allowTextInImage: false,
    promptAnchor:
      DEFAULT_VISUAL_STYLES[finalStyleKey]?.promptAnchor ||
      fallbackStyleDef.promptAnchor
  };

  const allowedRatios =
    Array.isArray(plan.allowedAspectRatios) &&
      plan.allowedAspectRatios.length > 0
      ? plan.allowedAspectRatios
      : ALLOWED_ASPECT_RATIOS;
  const rawRatio =
    ov.aspectRatio ||
    videoConfig.aspectRatio ||
    userInputs.aspectRatio ||
    meta.aspectRatio ||
    src.aspectRatio ||
    plan.defaultAspectRatio ||
    PIPELINE_REGISTRY_DEFAULTS.defaultAspectRatio;
  const aspectRatio = allowedRatios.includes(rawRatio)
    ? rawRatio
    : allowedRatios.includes(plan.defaultAspectRatio)
      ? plan.defaultAspectRatio
      : allowedRatios[0];

  const allowedRes =
    Array.isArray(plan.allowedResolutions) &&
      plan.allowedResolutions.length > 0
      ? plan.allowedResolutions
      : ALLOWED_RESOLUTIONS;
  const rawRes = String(
    ov.resolution ||
    videoConfig.resolution ||
    userInputs.resolution ||
    meta.resolution ||
    src.resolution ||
    plan.defaultResolution ||
    PIPELINE_REGISTRY_DEFAULTS.defaultResolution
  )
    .trim()
    .toLowerCase();
  const resolution = allowedRes.includes(rawRes)
    ? rawRes
    : allowedRes.includes(plan.defaultResolution)
      ? plan.defaultResolution
      : allowedRes[0];

  const rawMediaMode = String(
    ov.mediaMode ||
    videoConfig.mediaMode ||
    userInputs.mediaMode ||
    meta.mediaMode ||
    src.mediaMode ||
    plan.defaultMediaMode ||
    fallbackMediaModeKey
  )
    .trim()
    .toLowerCase();

  const mediaModeAllowed =
    plan.allowedMediaModes === 'all' ||
    !Array.isArray(plan.allowedMediaModes) ||
    plan.allowedMediaModes.some((m) => {
      const normM = String(m).toLowerCase();
      const normR =
        rawMediaMode === 'motion_image' ? 'motion_images_only' : rawMediaMode;
      const normMAlt = normM === 'motion_image' ? 'motion_images_only' : normM;
      return normM === rawMediaMode || normMAlt === normR;
    });

  const maxMotion = Number(plan.maxMotionImagesPerVideo ?? 0);
  const mediaModeKey =
    mediaModeAllowed &&
      (plan.maxMotionImagesPerVideo === null ||
        maxMotion > 0 ||
        rawMediaMode === fallbackMediaModeKey)
      ? resolveMediaMode(rawMediaMode, plan.defaultMediaMode || fallbackMediaModeKey)
      : fallbackMediaModeKey;

  return {
    presetKey: resolvedPresetKey,
    activeVariantKey,
    categoryKey,
    variantMotion: matchedVariant?.motion || null,
    aspectRatio,
    resolution,
    style: {
      ...styleDef,
      key: finalStyleKey
    },
    mediaModeKey
  };
}

function buildNormalizedPipelinePayload(rawInput = {}, adminOverrides = {}) {
  const src = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const overrides =
    adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};
  const resolvedParams = resolvePipelineParameters(src, overrides);

  const meta = {
    ...(src.meta || {}),
    ...(overrides.meta || {}),
    userPlan: resolvedParams.meta.userPlan,
    product: resolvedParams.meta.product,
    preset: resolvedParams.preset.key,
    presetVariant: resolvedParams.preset.activeVariant,
    visualStyle: resolvedParams.visualFormat.style.key,
    mediaMode: resolvedParams.visualFormat.mediaMode.key,
    aspectRatio: resolvedParams.format.aspectRatio,
    resolution: resolvedParams.format.resolution,
    targetDurationSeconds: resolvedParams.voiceAndScript.script.durationSeconds
  };

  const userInputs = {
    ...(src.userInputs || {}),
    ...(overrides.userInputs || {})
  };

  const videoConfig = {
    ...(src.videoConfig || {}),
    ...(overrides.videoConfig || {}),
    aspectRatio: resolvedParams.format.aspectRatio,
    resolution: resolvedParams.format.resolution,
    visualStyle: resolvedParams.visualFormat.style.key,
    mediaMode: resolvedParams.visualFormat.mediaMode.key
  };

  return {
    ...src,
    meta,
    userInputs,
    videoConfig,
    aspectRatio: resolvedParams.format.aspectRatio,
    resolvedParams
  };
}

module.exports = {
  ALLOWED_ASPECT_RATIOS,
  ALLOWED_RESOLUTIONS,
  ALLOWED_MEDIA_MODES,
  DEFAULT_VISUAL_STYLES,
  resolveSceneMediaType,
  resolvePlanConstrainedFormat,
  resolvePipelineParameters,
  buildNormalizedPipelinePayload,
  buildJobSettings
};
