// server/config/params/pipelineRegistry.js
const { GLOBALS } = require('../globals');
const { clampNumber, normalizeKey } = require('../../utils/sharedHelpers');

const ALLOWED_ASPECT_RATIOS = ['16:9', '9:16', '1:1'];
const ALLOWED_RESOLUTIONS = ['720p', '1080p', '4k'];
const ALLOWED_MEDIA_MODES = ['static_only', 'motion_images_only', 'hybrid_motion'];
const ALLOWED_SCENE_ROLES = ['hook', 'body', 'cta'];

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
    GLOBALS && typeof GLOBALS.VISUAL_STYLES === 'object' ? GLOBALS.VISUAL_STYLES : {};

  if (normalizedKey && Object.prototype.hasOwnProperty.call(globalStyles, normalizedKey)) {
    const entry = globalStyles[normalizedKey];
    if (entry && typeof entry === 'object') {
      return { key: normalizedKey, ...entry };
    }
  }

  if (normalizedKey && Object.prototype.hasOwnProperty.call(DEFAULT_VISUAL_STYLES, normalizedKey)) {
    return { ...DEFAULT_VISUAL_STYLES[normalizedKey] };
  }

  return null;
}

function resolvePlanDefinition(rawPlan) {
  const policies =
    GLOBALS && typeof GLOBALS.PLAN_POLICIES === 'object' ? GLOBALS.PLAN_POLICIES : {};
  const fallback = {
    key: 'free_trial',
    allowedDurationsSec: [30],
    maxDurationSeconds: 30,
    defaultDurationSeconds: 30,
    sceneRange: '4 to 5',
    allowCustomScript: false,
    defaultAspectRatio: '9:16',
    maxMotionImagesPerVideo: 0
  };

  const planKey = normalizeKey(rawPlan, {}, policies, 'free_trial');
  const policy = policies[planKey] || fallback;
  const allowedDurations =
    Array.isArray(policy.allowedDurationsSec) && policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : [Number(policy.maxDurationSeconds) || 30];

  const maxDurationSeconds = Number(policy.maxDurationSeconds) || Math.max(...allowedDurations);
  const defaultDurationSeconds =
    Number(policy.defaultDurationSeconds) || allowedDurations[0] || maxDurationSeconds;

  return {
    ...fallback,
    ...policy,
    key: planKey,
    allowedDurationsSec: allowedDurations,
    maxDurationSeconds,
    defaultDurationSeconds
  };
}

function resolveAspectRatio(rawRatio, fallbackRatio = '9:16') {
  const candidate = String(rawRatio || '').trim();
  if (ALLOWED_ASPECT_RATIOS.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_ASPECT_RATIOS.includes(fallbackRatio) ? fallbackRatio : '9:16';
}

function resolveResolution(rawResolution, fallbackResolution = '1080p') {
  const candidate = String(rawResolution || '').trim().toLowerCase();
  if (ALLOWED_RESOLUTIONS.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_RESOLUTIONS.includes(fallbackResolution) ? fallbackResolution : '1080p';
}

function resolveMediaMode(rawMediaMode, fallbackMode = 'static_only') {
  const candidate = String(rawMediaMode || '').trim().toLowerCase();
  if (ALLOWED_MEDIA_MODES.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_MEDIA_MODES.includes(fallbackMode) ? fallbackMode : 'static_only';
}

function resolveSceneMediaType(mediaModeOrObj = {}, role = 'body', requestedMediaType = null) {
  const modeKey =
    typeof mediaModeOrObj === 'string'
      ? resolveMediaMode(mediaModeOrObj)
      : resolveMediaMode(mediaModeOrObj?.key || mediaModeOrObj?.mediaMode);

  const normalizedRole = ALLOWED_SCENE_ROLES.includes(String(role || '').toLowerCase())
    ? String(role).toLowerCase()
    : 'body';

  const normalizedRequested = String(requestedMediaType || '').trim().toLowerCase();

  if (modeKey === 'static_only') {
    return 'static_image';
  }

  if (modeKey === 'motion_images_only') {
    return 'motion_image';
  }

  // hybrid_motion: prioriza hook y cta con movimiento si no se especifica estático
  if (normalizedRequested === 'static_image' || normalizedRequested === 'motion_image') {
    return normalizedRequested;
  }
  return normalizedRole === 'hook' || normalizedRole === 'cta' ? 'motion_image' : 'static_image';
}

function resolvePipelineParameters(rawInput = {}, adminOverrides = {}) {
  const src = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const overrides = adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};

  const meta = { ...(src.meta || {}), ...(overrides.meta || {}) };
  const userInputs = { ...(src.userInputs || {}), ...(overrides.userInputs || {}) };
  const videoConfig = { ...(src.videoConfig || {}), ...(overrides.videoConfig || {}) };
  const voiceConfig = { ...(src.voiceConfig || {}), ...(overrides.voiceConfig || {}) };
  const orchestration = { ...(src.orchestration || {}), ...(overrides.orchestration || {}) };

  const plan = resolvePlanDefinition(
    overrides.userPlan || meta.userPlan || userInputs.userPlan || src.userPlan || 'free_trial'
  );

  const product = String(
    overrides.product || meta.product || userInputs.product || src.product || 'studio_lite'
  )
    .trim()
    .toLowerCase();

  const presetKey = normalizeKey(
    overrides.preset ||
      meta.preset ||
      userInputs.preset ||
      videoConfig.preset ||
      'default',
    (GLOBALS && GLOBALS.PRESET_ALIASES) || {},
    (GLOBALS && GLOBALS.BASE_PRESET_MODIFIERS) || {},
    'default'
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
    plan.defaultAspectRatio || '9:16'
  );

  const resolution = resolveResolution(
    overrides.resolution ||
      videoConfig.resolution ||
      userInputs.resolution ||
      meta.resolution ||
      src.resolution,
    '1080p'
  );

  const promptFraming =
    aspectRatio === '9:16'
      ? 'Vertical 9:16 mobile framing, centered subject composition with clean headroom and breathing room for vertical framing'
      : aspectRatio === '1:1'
        ? 'Square 1:1 balanced composition, clear central subject focus'
        : 'Widescreen 16:9 cinematic composition, balanced left-to-right spatial framing';

  const rawStyleKey =
    overrides.visualStyle ||
    videoConfig.visualStyle ||
    userInputs.visualStyle ||
    meta.visualStyle ||
    src.visualStyle ||
    '3d_animation';

  const styleDef = getVisualStyleDefinition(rawStyleKey);
  const resolvedStyle = styleDef || {
    key: String(rawStyleKey || '3d_animation').trim().toLowerCase(),
    label: String(rawStyleKey || '3D Animation'),
    allowTextInImage: false,
    promptAnchor: DEFAULT_VISUAL_STYLES['3d_animation'].promptAnchor
  };

  const mediaModeKey = resolveMediaMode(
    overrides.mediaMode ||
      videoConfig.mediaMode ||
      userInputs.mediaMode ||
      meta.mediaMode ||
      src.mediaMode ||
      'motion_images_only'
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

  const endingBufferSeconds =
    typeof (overrides.endingBufferSeconds ??
      orchestration.endingBufferSeconds ??
      userInputs.endingBufferSeconds) === 'number'
      ? clampNumber(
          overrides.endingBufferSeconds ??
            orchestration.endingBufferSeconds ??
            userInputs.endingBufferSeconds,
          0,
          10,
          2
        )
      : 2;

  const languageRaw = String(
    overrides.language ||
      userInputs.language ||
      meta.language ||
      videoConfig.language ||
      src.language ||
      'es'
  )
    .trim()
    .toLowerCase();
  const language = languageRaw.startsWith('en') ? 'en' : 'es';

  const sfxDirective = {
    enabled: Boolean(
      overrides.sfxEnabled ??
        meta.sfxEnabled ??
        userInputs.sfxEnabled ??
        videoConfig.sfxEnabled ??
        false
    ),
    maxCuesPerVideo: Number(
      overrides.maxSfxCues ?? meta.maxSfxCues ?? userInputs.maxSfxCues ?? 0
    ),
    preferredCategories: ['whoosh', 'ambient', 'impact'],
    allowedTimings: ['on_enter', 'mid_scene', 'on_beat'],
    defaultGain: 0.18,
    minGain: 0.08,
    maxGain: 0.28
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
        pacing: overrides.pacing || orchestration.pacing || userInputs.pacing || 'balanced',
        tone: overrides.tone || userInputs.tone || 'engaging'
      },
      voice: {
        modelId:
          overrides.voiceModelId ||
          voiceConfig.modelId ||
          meta.voiceModelId ||
          userInputs.voiceModelId ||
          null,
        id: overrides.voiceId || voiceConfig.voiceId || meta.voiceId || userInputs.voiceId || null,
        voiceName:
          overrides.voiceName ||
          voiceConfig.voiceName ||
          meta.voiceName ||
          userInputs.voiceName ||
          null,
        key: overrides.voiceSlot || voiceConfig.voiceSlot || meta.voice || userInputs.voice || null
      },
      sfxDirective
    }
  };
}

function buildNormalizedPipelinePayload(rawInput = {}, adminOverrides = {}) {
  const src = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const overrides = adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};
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
  resolvePipelineParameters,
  buildNormalizedPipelinePayload
};
