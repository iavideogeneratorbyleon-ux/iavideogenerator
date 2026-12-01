// server/config/params/buildJobSettings.js
const {
  GLOBALS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PRESET_ALIASES,
  PLAN_PRESET_POLICIES,
  VISUAL_STYLES,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN,
  NARRATION_DEFAULTS
} = require('../globals');

const GLOBAL_JOB_SETTINGS =
  GLOBALS && typeof GLOBALS.JOB_SETTINGS_DEFAULTS === 'object'
    ? GLOBALS.JOB_SETTINGS_DEFAULTS
    : {};

const GLOBAL_NARRATION =
  NARRATION_DEFAULTS && typeof NARRATION_DEFAULTS === 'object'
    ? NARRATION_DEFAULTS
    : {};

const JOB_SETTINGS_DEFAULTS = {
  defaultPlanKey: GLOBAL_JOB_SETTINGS.defaultPlanKey || 'free_trial',
  defaultContentPurpose:
    GLOBAL_NARRATION.defaultContentPurpose ||
    GLOBAL_JOB_SETTINGS.defaultContentPurpose ||
    'general_narration',
  socialMediaPurpose: GLOBAL_JOB_SETTINGS.socialMediaPurpose || 'social_media',
  generalNarrationPurpose:
    GLOBAL_JOB_SETTINGS.generalNarrationPurpose || 'general_narration',
  openingMaxSeconds: GLOBAL_NARRATION.openingMaxSeconds ?? 4,
  defaultTone: GLOBAL_NARRATION.defaultTone || 'engaging',
  defaultFps: GLOBAL_NARRATION.defaultFps ?? 30,
  defaultMode: GLOBAL_JOB_SETTINGS.defaultMode || 'idea',
  defaultLanguage: GLOBAL_JOB_SETTINGS.defaultLanguage || 'es',
  defaultPresetKey: GLOBAL_JOB_SETTINGS.defaultPresetKey || 'default',
  defaultVisualStyle:
    GLOBAL_JOB_SETTINGS.defaultVisualStyle || 'minimalist_flat',
  defaultMediaMode: GLOBAL_JOB_SETTINGS.defaultMediaMode || 'static_only',
  defaultAspectRatio: GLOBAL_JOB_SETTINGS.defaultAspectRatio || '9:16',
  defaultResolution: GLOBAL_JOB_SETTINGS.defaultResolution || '720p',
  defaultQualityTier: GLOBAL_JOB_SETTINGS.defaultQualityTier || 'standard',
  defaultMaxHookLength: GLOBAL_JOB_SETTINGS.defaultMaxHookLength ?? 150,
  defaultMaxMotionImages: GLOBAL_JOB_SETTINGS.defaultMaxMotionImages ?? 0,
  watermark: {
    text: GLOBAL_NARRATION.watermark?.text || 'Power by Cempa.ai',
    position: GLOBAL_NARRATION.watermark?.position || 'top_right',
    requiredDefault: GLOBAL_JOB_SETTINGS.watermarkRequiredDefault ?? true
  },
  hookMaxLengthByPlan: {
    free_trial: 0,
    pay_per_video: 150,
    pro: 220,
    unlimited: 220,
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_JOB_SETTINGS.hookMaxLengthByPlan || {})
  },
  outroMaxLengthByPlan: {
    free_trial: 0,
    pay_per_video: 150,
    pro: 220,
    unlimited: 220,
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_JOB_SETTINGS.outroMaxLengthByPlan || {})
  },
  fallbackPlanPresetPolicy: {
    allowAllCategories: false,
    allowAllVariants: false,
    allowedCategories: [
      'educational_and_explanatory',
      'travel_and_nature',
      'corporate_and_business'
    ],
    allowedVariants: [
      'educational_explainer',
      'nature_documentary',
      'corporate_presentation'
    ],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: {
      educational_and_explanatory: 'educational_explainer',
      travel_and_nature: 'nature_documentary',
      corporate_and_business: 'corporate_presentation'
    },
    ...(GLOBAL_JOB_SETTINGS.fallbackPlanPresetPolicy || {})
  }
};

function mergeResolutionDimensions(localDims, globalDims) {
  if (!globalDims || typeof globalDims !== 'object') {
    return localDims;
  }
  const merged = { ...localDims };
  for (const [ratio, resMap] of Object.entries(globalDims)) {
    if (!resMap || typeof resMap !== 'object') continue;
    merged[ratio] = {
      ...(merged[ratio] || {}),
      ...resMap
    };
  }
  return merged;
}

const LOCAL_RESOLUTION_DIMENSIONS = {
  '9:16': {
    '720p': { width: 720, height: 1280 },
    '1080p': { width: 1080, height: 1920 }
  },
  '1:1': {
    '720p': { width: 720, height: 720 },
    '1080p': { width: 1080, height: 1080 }
  },
  '16:9': {
    '720p': { width: 1280, height: 720 },
    '1080p': { width: 1920, height: 1080 }
  }
};

const RESOLUTION_DIMENSIONS = mergeResolutionDimensions(
  LOCAL_RESOLUTION_DIMENSIONS,
  GLOBALS?.RESOLUTION_DIMENSIONS
);

const HOOK_MAX_LENGTH_MAP = JOB_SETTINGS_DEFAULTS.hookMaxLengthByPlan;
const OUTRO_MAX_LENGTH_MAP = JOB_SETTINGS_DEFAULTS.outroMaxLengthByPlan;

const ALL_MEDIA_MODES = Array.from(
  new Set([
    'static_only',
    'motion_image',
    'motion_only',
    'motion_images_only',
    'short_video_clips',
    'mixed',
    'hybrid_motion',
    ...(Array.isArray(GLOBALS?.ALL_MEDIA_MODES) ? GLOBALS.ALL_MEDIA_MODES : [])
  ])
);

const DEFAULTS = {
  defaultContentPurpose: JOB_SETTINGS_DEFAULTS.defaultContentPurpose,
  openingMaxSeconds: JOB_SETTINGS_DEFAULTS.openingMaxSeconds,
  defaultTone: JOB_SETTINGS_DEFAULTS.defaultTone,
  defaultFps: JOB_SETTINGS_DEFAULTS.defaultFps,
  watermark: {
    text: JOB_SETTINGS_DEFAULTS.watermark.text,
    position: JOB_SETTINGS_DEFAULTS.watermark.position
  }
};

function getStyleProfile(visualStyleKey) {
  const styles = VISUAL_STYLES || {};
  const entry =
    styles[visualStyleKey] ||
    styles[JOB_SETTINGS_DEFAULTS.defaultVisualStyle] ||
    {};
  return {
    styleAnchor: entry.styleAnchor || entry.promptAnchor || '',
    negativeStyleGuard: entry.negativeStyleGuard || ''
  };
}

function pickFirst(...values) {
  for (const val of values) {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

function normalizePurpose(rawPurpose) {
  if (
    rawPurpose === JOB_SETTINGS_DEFAULTS.socialMediaPurpose ||
    rawPurpose === JOB_SETTINGS_DEFAULTS.generalNarrationPurpose
  ) {
    return rawPurpose;
  }
  return DEFAULTS.defaultContentPurpose;
}

function inferBlockModeFromNarrationMode(narrationMode, kind) {
  const normalized = String(narrationMode || '').trim().toLowerCase();
  if (normalized === 'continuous' || normalized === 'no_hook_cta' || normalized === 'no_hook') {
    return 'none';
  }
  if (normalized === 'custom') {
    return 'custom';
  }
  if (normalized === 'hook_and_cta') {
    return kind === 'opening' ? 'hook_social' : 'social_cta';
  }
  return undefined;
}

function resolveNarrationBlock({
  kind,
  rawMode,
  customText,
  contentPurpose,
  planApplied,
  allowCustomNarrationHooks,
  overridesApplied
}) {
  const isSocial = contentPurpose === JOB_SETTINGS_DEFAULTS.socialMediaPurpose;
  const defaultMode =
    kind === 'opening'
      ? isSocial
        ? 'hook_social'
        : 'narration'
      : isSocial
        ? 'social_cta'
        : 'narration';

  const normalizedMode = String(rawMode || '').trim().toLowerCase();
  const trimmedCustom = customText ? String(customText).trim() : '';

  if (normalizedMode === 'none') {
    return Object.freeze({
      mode: 'none',
      source: 'none',
      text: null,
      ...(kind === 'opening'
        ? { maxSeconds: DEFAULTS.openingMaxSeconds }
        : { allowSocialCta: false })
    });
  }

  const wantsCustom = normalizedMode === 'custom' || Boolean(trimmedCustom);
  if (wantsCustom) {
    if (!allowCustomNarrationHooks) {
      overridesApplied.push(
        `${kind}.mode (${planApplied}): custom -> ${defaultMode} (custom hooks not allowed on plan)`
      );
    } else if (trimmedCustom) {
      const lengthMap = kind === 'closing' ? OUTRO_MAX_LENGTH_MAP : HOOK_MAX_LENGTH_MAP;
      const maxLen =
        lengthMap[planApplied] ??
        JOB_SETTINGS_DEFAULTS.defaultMaxHookLength;
      const finalText =
        trimmedCustom.length > maxLen
          ? trimmedCustom.slice(0, maxLen).trim()
          : trimmedCustom;

      if (trimmedCustom.length > maxLen) {
        overridesApplied.push(
          `${kind}.text (${planApplied}): truncated to ${maxLen} chars`
        );
      }

      return Object.freeze({
        mode: 'custom',
        source: 'user_provided',
        text: finalText,
        ...(kind === 'opening'
          ? { maxSeconds: DEFAULTS.openingMaxSeconds }
          : { allowSocialCta: true })
      });
    } else {
      overridesApplied.push(
        `${kind}.mode (${planApplied}): custom without text -> ${defaultMode}`
      );
    }
  }

  const validModes =
    kind === 'opening'
      ? ['narration', 'hook_social']
      : ['narration', 'social_cta'];

  const resolvedMode = validModes.includes(normalizedMode)
    ? normalizedMode
    : defaultMode;

  if (normalizedMode && !validModes.includes(normalizedMode)) {
    overridesApplied.push(`${kind}.mode: ${normalizedMode} -> ${resolvedMode}`);
  }

  return Object.freeze({
    mode: resolvedMode,
    source: 'system_generated',
    text: null,
    ...(kind === 'opening'
      ? { maxSeconds: DEFAULTS.openingMaxSeconds }
      : { allowSocialCta: resolvedMode === 'social_cta' })
  });
}

function resolvePresetAndVariantForPlan({
  rawPreset,
  rawVariant,
  planApplied,
  planPolicy,
  overridesApplied
}) {
  const categories = PRESET_CATEGORIES || {};
  const variants = PRESET_VARIANTS || {};
  const aliases = PRESET_ALIASES || {};
  const presetPoliciesMap = PLAN_PRESET_POLICIES || {};

  const planPresetPolicy =
    presetPoliciesMap[planApplied] ||
    presetPoliciesMap[JOB_SETTINGS_DEFAULTS.defaultPlanKey] ||
    JOB_SETTINGS_DEFAULTS.fallbackPlanPresetPolicy;

  const allowedCategories =
    planPolicy.allowedPresetCategories ||
    (planPresetPolicy.allowAllCategories
      ? Object.keys(categories)
      : planPresetPolicy.allowedCategories || []);

  const allowedVariants =
    planPolicy.allowedPresetVariants ||
    (planPresetPolicy.allowAllVariants
      ? Object.keys(variants)
      : planPresetPolicy.allowedVariants || []);

  const defaultCategory =
    planPresetPolicy.defaultCategory ||
    JOB_SETTINGS_DEFAULTS.fallbackPlanPresetPolicy.defaultCategory;

  const normalizeToken = (val) =>
    String(val || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');

  const requestedPresetToken = normalizeToken(rawPreset);
  const requestedVariantToken = normalizeToken(rawVariant);

  let resolvedCategoryKey = null;
  let resolvedVariantKey = null;

  if (requestedVariantToken) {
    const mappedVariant = aliases[requestedVariantToken] || requestedVariantToken;
    if (variants[mappedVariant]) {
      resolvedVariantKey = mappedVariant;
      resolvedCategoryKey = variants[mappedVariant].category;
    }
  }

  if (
    !resolvedCategoryKey &&
    requestedPresetToken &&
    requestedPresetToken !== JOB_SETTINGS_DEFAULTS.defaultPresetKey
  ) {
    if (categories[requestedPresetToken]) {
      resolvedCategoryKey = requestedPresetToken;
    } else if (variants[requestedPresetToken]) {
      resolvedVariantKey = requestedPresetToken;
      resolvedCategoryKey = variants[requestedPresetToken].category;
    } else {
      const aliased = aliases[requestedPresetToken];
      if (aliased && variants[aliased]) {
        resolvedVariantKey = aliased;
        resolvedCategoryKey = variants[aliased].category;
      } else if (aliased) {
        const matchedCat = Object.values(categories).find(
          (cat) => cat.basePreset === aliased
        );
        if (matchedCat) {
          resolvedCategoryKey = matchedCat.key;
        }
      }
    }
  }

  if (!resolvedCategoryKey || !allowedCategories.includes(resolvedCategoryKey)) {
    if (
      requestedPresetToken &&
      requestedPresetToken !== JOB_SETTINGS_DEFAULTS.defaultPresetKey
    ) {
      overridesApplied.push(
        `presetCategory (${planApplied}): ${requestedPresetToken} -> ${defaultCategory}`
      );
    }
    resolvedCategoryKey = defaultCategory;
  }

  if (!resolvedVariantKey || !allowedVariants.includes(resolvedVariantKey)) {
    const fallbackVariant =
      planPresetPolicy.defaultVariantByCategory?.[resolvedCategoryKey] ||
      Object.values(variants).find(
        (v) =>
          v.category === resolvedCategoryKey &&
          allowedVariants.includes(v.key)
      )?.key ||
      allowedVariants[0] ||
      null;

    if (requestedVariantToken && requestedVariantToken !== fallbackVariant) {
      overridesApplied.push(
        `presetVariant (${planApplied}): ${requestedVariantToken} -> ${fallbackVariant}`
      );
    }
    resolvedVariantKey = fallbackVariant;
  }

  const categoryObj = categories[resolvedCategoryKey] || null;
  const variantObj = resolvedVariantKey ? variants[resolvedVariantKey] || null : null;

  const presetKey =
    variantObj?.basePreset ||
    categoryObj?.basePreset ||
    requestedPresetToken ||
    JOB_SETTINGS_DEFAULTS.defaultPresetKey;

  return {
    presetCategory: resolvedCategoryKey,
    presetKey,
    presetVariant: resolvedVariantKey,
    variantVisualStyle: variantObj?.visualStyle || null
  };
}

function buildJobSettings(rawInput = {}, planPolicy = {}) {
  const safeRawInput = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const safePlanPolicy =
    planPolicy && typeof planPolicy === 'object' ? planPolicy : {};
  const overridesApplied = [];
  const warnings = [];

  const userInputs = safeRawInput.userInputs || {};
  const incomingSettings = safeRawInput.settings || {};
  const meta = safeRawInput.meta || {};
  const videoConfig = safeRawInput.videoConfig || {};
  const voiceConfig = safeRawInput.voiceConfig || {};
  const musicConfig = safeRawInput.musicConfig || {};

  const planApplied = pickFirst(
    meta.userPlan,
    safeRawInput.userPlan,
    incomingSettings.planApplied,
    safePlanPolicy.planKey,
    JOB_SETTINGS_DEFAULTS.defaultPlanKey
  );

  const allowedDurations =
    safePlanPolicy.allowedDurations ||
    safePlanPolicy.allowedDurationsSec || [30];
  const allowedAspectRatios = safePlanPolicy.allowedAspectRatios || [
    JOB_SETTINGS_DEFAULTS.defaultAspectRatio
  ];
  const allowedResolutions = safePlanPolicy.allowedResolutions || [
    JOB_SETTINGS_DEFAULTS.defaultResolution
  ];

  const allowedMediaModes =
    safePlanPolicy.allowedMediaModes === 'all'
      ? ALL_MEDIA_MODES
      : Array.isArray(safePlanPolicy.allowedMediaModes)
        ? safePlanPolicy.allowedMediaModes
        : [JOB_SETTINGS_DEFAULTS.defaultMediaMode];

  const allowedVisualStyles =
    safePlanPolicy.allowedVisualStyles === 'all'
      ? Object.keys(VISUAL_STYLES || {})
      : safePlanPolicy.allowedVisualStyles || Object.keys(VISUAL_STYLES || {});

  const rawDuration = pickFirst(
    safeRawInput.targetDurationSeconds,
    userInputs.targetDurationSeconds,
    incomingSettings.durationSeconds,
    userInputs.durationSeconds
  );
  const requestedDuration =
    rawDuration !== undefined ? Number(rawDuration) : NaN;
  const durationSeconds =
    Number.isFinite(requestedDuration) && allowedDurations.includes(requestedDuration)
      ? requestedDuration
      : (safePlanPolicy.defaultDurationSeconds ?? allowedDurations[0]);
  if (
    Number.isFinite(requestedDuration) &&
    requestedDuration !== durationSeconds
  ) {
    overridesApplied.push(
      `durationSeconds: ${requestedDuration} -> ${durationSeconds}`
    );
  }

  const rawAspectRatio = pickFirst(
    safeRawInput.aspectRatio,
    userInputs.aspectRatio,
    videoConfig.aspectRatio,
    incomingSettings.aspectRatio
  );
  const aspectRatio = allowedAspectRatios.includes(rawAspectRatio)
    ? rawAspectRatio
    : allowedAspectRatios[0];
  if (rawAspectRatio && rawAspectRatio !== aspectRatio) {
    overridesApplied.push(`aspectRatio: ${rawAspectRatio} -> ${aspectRatio}`);
  }

  const rawResolution = pickFirst(
    safeRawInput.resolution,
    userInputs.resolution,
    videoConfig.resolution,
    incomingSettings.resolution
  );
  const resolution = allowedResolutions.includes(rawResolution)
    ? rawResolution
    : (safePlanPolicy.defaultResolution ?? allowedResolutions[0]);
  if (rawResolution && rawResolution !== resolution) {
    overridesApplied.push(`resolution: ${rawResolution} -> ${resolution}`);
  }

  const fallbackDims =
    RESOLUTION_DIMENSIONS[JOB_SETTINGS_DEFAULTS.defaultAspectRatio]?.[
    JOB_SETTINGS_DEFAULTS.defaultResolution
    ] || { width: 720, height: 1280 };
  const dims =
    (RESOLUTION_DIMENSIONS[aspectRatio] &&
      RESOLUTION_DIMENSIONS[aspectRatio][resolution]) ||
    fallbackDims;

  const rawPresetInput = pickFirst(
    safeRawInput.presetCategory,
    userInputs.presetCategory,
    safeRawInput.preset,
    userInputs.preset,
    videoConfig.preset,
    meta.preset,
    incomingSettings.presetKey,
    JOB_SETTINGS_DEFAULTS.defaultPresetKey
  );
  const rawVariantInput = pickFirst(
    safeRawInput.presetVariant,
    userInputs.presetVariant,
    videoConfig.presetVariant,
    meta.presetVariant,
    incomingSettings.presetVariant,
    null
  );

  const {
    presetCategory,
    presetKey,
    presetVariant,
    variantVisualStyle
  } = resolvePresetAndVariantForPlan({
    rawPreset: rawPresetInput,
    rawVariant: rawVariantInput,
    planApplied,
    planPolicy: safePlanPolicy,
    overridesApplied
  });

  const rawVisualStyle = pickFirst(
    safeRawInput.visualStyle,
    userInputs.visualStyle,
    videoConfig.visualStyle,
    incomingSettings.visualStyle,
    variantVisualStyle
  );
  const visualStyle = allowedVisualStyles.includes(rawVisualStyle)
    ? rawVisualStyle
    : JOB_SETTINGS_DEFAULTS.defaultVisualStyle;
  if (rawVisualStyle && rawVisualStyle !== visualStyle) {
    overridesApplied.push(`visualStyle: ${rawVisualStyle} -> ${visualStyle}`);
  }

  const styleProfile = getStyleProfile(visualStyle);

  const rawMediaMode = pickFirst(
    safeRawInput.mediaMode,
    userInputs.mediaMode,
    videoConfig.mediaMode,
    videoConfig.mediaGeneration?.mode,
    meta.mediaMode,
    incomingSettings.mediaMode
  );
  const mediaMode = allowedMediaModes.includes(rawMediaMode)
  ? rawMediaMode
  : (safePlanPolicy.defaultMediaMode ??
    allowedMediaModes[0] ??
    JOB_SETTINGS_DEFAULTS.defaultMediaMode);
  if (rawMediaMode && rawMediaMode !== mediaMode) {
    overridesApplied.push(`mediaMode: ${rawMediaMode} -> ${mediaMode}`);
  }

  const resolvedMode = pickFirst(
    safeRawInput.mode,
    userInputs.mode,
    incomingSettings.mode,
    JOB_SETTINGS_DEFAULTS.defaultMode
  );
  const resolvedRawContent = String(
    pickFirst(
      safeRawInput.rawContent,
      userInputs.rawContent,
      safeRawInput.prompt,
      userInputs.prompt,
      incomingSettings.rawContent,
      ''
    )
  );
  const resolvedLanguage = pickFirst(
    safeRawInput.language,
    userInputs.language,
    incomingSettings.language,
    meta.language,
    voiceConfig.language,
    JOB_SETTINGS_DEFAULTS.defaultLanguage
  );
  const resolvedVoiceId =
    pickFirst(
      safeRawInput.voiceId,
      userInputs.voiceId,
      voiceConfig.voiceId,
      incomingSettings.voiceId
    ) || null;
  const resolvedMusicTrackKey =
    pickFirst(
      safeRawInput.music?.trackKey,
      incomingSettings.music?.trackKey,
      userInputs.musicTrackKey,
      musicConfig.track,
      musicConfig.trackKey
    ) || null;

  const contentPurpose = normalizePurpose(
    pickFirst(
      safeRawInput.contentPurpose,
      userInputs.contentPurpose,
      incomingSettings.narration?.contentPurpose
    )
  );

  const allowCustomNarrationHooks =
    safePlanPolicy.allowCustomNarrationHooks ??
    planApplied !== JOB_SETTINGS_DEFAULTS.defaultPlanKey;

  const rawNarrationMode = pickFirst(
    safeRawInput.narrationMode,
    userInputs.narrationMode,
    videoConfig.narrationMode,
    meta.narrationMode
  );

  const opening = resolveNarrationBlock({
    kind: 'opening',
    rawMode: pickFirst(
      safeRawInput.openingMode,
      userInputs.openingMode,
      inferBlockModeFromNarrationMode(rawNarrationMode, 'opening')
    ),
    customText: pickFirst(
      safeRawInput.customNarrationHook,
      userInputs.customNarrationHook,
      videoConfig.customNarrationHook,
      meta.customNarrationHook,
      safeRawInput.introHookText,
      userInputs.introHookText,
      incomingSettings.narration?.opening?.text
    ),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    overridesApplied
  });

  const closing = resolveNarrationBlock({
    kind: 'closing',
    rawMode: pickFirst(
      safeRawInput.closingMode,
      userInputs.closingMode,
      inferBlockModeFromNarrationMode(rawNarrationMode, 'closing')
    ),
    customText: pickFirst(
      safeRawInput.customOutroCta,
      userInputs.customOutroCta,
      videoConfig.customOutroCta,
      meta.customOutroCta,
      safeRawInput.outroText,
      userInputs.outroText,
      incomingSettings.narration?.closing?.text
    ),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    overridesApplied
  });

  if (
    contentPurpose === JOB_SETTINGS_DEFAULTS.generalNarrationPurpose &&
    closing.mode === 'social_cta'
  ) {
    warnings.push(
      `closingMode is social_cta while contentPurpose is ${JOB_SETTINGS_DEFAULTS.generalNarrationPurpose}`
    );
  }

  const capabilities = Object.freeze({
    allowCustomNarrationHooks,
    allowedMediaModes,
    maxMotionImagesPerVideo:
      safePlanPolicy.maxMotionImagesPerVideo ??
      JOB_SETTINGS_DEFAULTS.defaultMaxMotionImages,
    allowProVoices: Boolean(safePlanPolicy.allowProVoices),
    allowCustomScript: Boolean(safePlanPolicy.allowCustomScript),
    allowCustomOverrides: Boolean(safePlanPolicy.allowCustomOverrides),
    ffmpegIncludedInApiCost: false
  });

  const settings = Object.freeze({
    sourceOfTruth: true,
    planApplied,
    mode: resolvedMode,
    rawContent: resolvedRawContent,
    language: resolvedLanguage,
    presetCategory,
    presetKey,
    presetVariant,
    visualStyle,
    styleAnchor: styleProfile.styleAnchor,
    negativeStyleGuard: styleProfile.negativeStyleGuard,
    mediaMode,
    aspectRatio,
    resolution,
    width: dims.width,
    height: dims.height,
    fps:
      Number(
        pickFirst(
          safeRawInput.fps,
          userInputs.fps,
          videoConfig.fps,
          incomingSettings.fps,
          DEFAULTS.defaultFps
        )
      ) || DEFAULTS.defaultFps,
    durationSeconds,
    voiceId: resolvedVoiceId,
    tone: pickFirst(
      safeRawInput.tone,
      userInputs.tone,
      incomingSettings.tone,
      DEFAULTS.defaultTone
    ),
    narration: Object.freeze({
      contentPurpose,
      opening,
      closing
    }),
    subtitles: Object.freeze({
      enabled:
        pickFirst(
          safeRawInput.subtitles?.enabled,
          incomingSettings.subtitles?.enabled,
          videoConfig.subtitles?.enabled,
          userInputs.subtitles
        ) ?? true,
      styleKey:
        pickFirst(
          safeRawInput.subtitles?.styleKey,
          incomingSettings.subtitles?.styleKey,
          videoConfig.subtitles?.styleKey,
          userInputs.subtitleStyleKey,
          presetKey
        ) || JOB_SETTINGS_DEFAULTS.defaultPresetKey,
      burnIn: true
    }),
    watermark: Object.freeze({
      enabled:
        safePlanPolicy.watermarkRequired ??
        JOB_SETTINGS_DEFAULTS.watermark.requiredDefault,
      text: DEFAULTS.watermark.text,
      position: DEFAULTS.watermark.position
    }),
    music: Object.freeze({
      enabled:
        pickFirst(
          safeRawInput.music?.enabled,
          incomingSettings.music?.enabled,
          musicConfig.enabled,
          userInputs.music
        ) ?? true,
      trackKey: resolvedMusicTrackKey,
      duckingEnabled:
        pickFirst(
          safeRawInput.music?.duckingEnabled,
          incomingSettings.music?.duckingEnabled,
          musicConfig.ducking,
          userInputs.musicDuckingEnabled
        ) ?? true
    }),
    videoGeneration: Object.freeze({
      nativeAudio: Boolean(
        pickFirst(
          safeRawInput.includeNativeAudio,
          videoConfig.includeNativeAudio,
          safeRawInput.videoGeneration?.nativeAudio,
          incomingSettings.videoGeneration?.nativeAudio
        )
      ),
      qualityTier:
        pickFirst(
          safeRawInput.videoGeneration?.qualityTier,
          incomingSettings.videoGeneration?.qualityTier,
          JOB_SETTINGS_DEFAULTS.defaultQualityTier
        ) || JOB_SETTINGS_DEFAULTS.defaultQualityTier
    })
  });

  return {
    settings,
    capabilities,
    diagnostics: {
      overridesApplied,
      warnings,
      errors: []
    }
  };
}

module.exports = { buildJobSettings };
