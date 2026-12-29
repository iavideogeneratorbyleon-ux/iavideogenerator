// server/config/params/buildJobSettings.js
const {
  GLOBALS,
  ALL_MEDIA_MODES: GLOBAL_ALL_MEDIA_MODES,
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PLAN_PRESET_POLICIES,
  PLAN_POLICIES,
  VISUAL_STYLES,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN,
  NARRATION_DEFAULTS,
  resolvePresetKey
} = require('../globals');
const {
  normalizeMediaMode,
  getAspectDimensions,
  resolveUserInputMode
} = require('../../utils/sharedHelpers');

const {
  getStudioLiteAllowedVisualStyles,
  resolveStudioLiteVisualStyleKey,
  requireStudioLiteMediaMode
} = require('./visualFormatParams');

const { resolveStudioLiteVoiceSelection } = require('./voiceAndScriptParams');
const { selectStudioLiteSubtitles } = require('../../utils/studioLiteSubtitleSelection');
const { resolveStudioLiteMusicSelection } = require('../../utils/musicCatalog');
const { resolveStudioLiteNarrationSelection } = require('../../utils/studioLiteNarrationSelection');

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

const HOOK_MAX_LENGTH_MAP = JOB_SETTINGS_DEFAULTS.hookMaxLengthByPlan;
const OUTRO_MAX_LENGTH_MAP = JOB_SETTINGS_DEFAULTS.outroMaxLengthByPlan;

const ALL_MEDIA_MODES = Array.from(
  new Set([
    ...(Array.isArray(GLOBAL_ALL_MEDIA_MODES) ? GLOBAL_ALL_MEDIA_MODES : []),
    ...(Array.isArray(GLOBALS?.ALL_MEDIA_MODES) ? GLOBALS.ALL_MEDIA_MODES : []),
    'static_only',
    'motion_image',
    'motion_only',
    'motion_images_only',
    'short_video_clips',
    'mixed',
    'hybrid_motion'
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

function normalizeVariantToken(rawVariant) {
  if (!rawVariant || typeof rawVariant !== 'string') return '';
  return rawVariant
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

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
  const normalized = String(narrationMode || '')
    .trim()
    .toLowerCase();
  if (
    normalized === 'none' ||
    normalized === 'continuous' ||
    normalized === 'no_hook_cta' ||
    normalized === 'no_hook' ||
    normalized === 'no_cta' ||
    normalized === 'off'
  ) {
    return 'none';
  }
  if (normalized === 'custom' || normalized === 'user_provided') {
    return 'custom';
  }
  if (
    normalized === 'auto' ||
    normalized === 'system' ||
    normalized === 'system_generated' ||
    normalized === 'social' ||
    normalized === 'hook_and_cta'
  ) {
    return 'auto';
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
  preserveCustomText = false,
  overridesApplied
}) {
  const isSocial = contentPurpose === JOB_SETTINGS_DEFAULTS.socialMediaPurpose;
  const socialMode = kind === 'opening' ? 'hook_social' : 'social_cta';
  const defaultMode = isSocial ? socialMode : 'narration';

  const normalizedMode = String(rawMode || '')
    .trim()
    .toLowerCase();
  const trimmedCustom = customText ? String(customText).trim() : '';

  // Opcion B: narracion continua sin hook/CTA
  if (
    normalizedMode === 'none' ||
    normalizedMode === 'continuous' ||
    normalizedMode === 'no_hook_cta' ||
    normalizedMode === 'no_hook' ||
    normalizedMode === 'no_cta' ||
    normalizedMode === 'off'
  ) {
    return Object.freeze({
      mode: 'none',
      source: 'none',
      text: null,
      ...(kind === 'opening'
        ? { maxSeconds: DEFAULTS.openingMaxSeconds }
        : { allowSocialCta: false })
    });
  }

  // Opcion C: hook/CTA personalizado explicitamente
  const wantsCustom =
    normalizedMode === 'custom' ||
    normalizedMode === 'user_provided' ||
    (normalizedMode === '' && Boolean(trimmedCustom));

  if (wantsCustom) {
    if (!allowCustomNarrationHooks) {
      overridesApplied.push(
        `${kind}.mode (${planApplied}): custom -> ${socialMode} (custom hooks not allowed on plan)`
      );
      return Object.freeze({
        mode: socialMode,
        source: 'system_generated',
        text: null,
        ...(kind === 'opening'
          ? { maxSeconds: DEFAULTS.openingMaxSeconds }
          : { allowSocialCta: true })
      });
    }

    if (trimmedCustom) {
      const lengthMap =
        kind === 'closing' ? OUTRO_MAX_LENGTH_MAP : HOOK_MAX_LENGTH_MAP;
      const maxLen =
        lengthMap[planApplied] ?? JOB_SETTINGS_DEFAULTS.defaultMaxHookLength;
      const shouldTruncate = !preserveCustomText && trimmedCustom.length > maxLen;
      const finalText = shouldTruncate ? trimmedCustom.slice(0, maxLen).trim() : trimmedCustom;

      if (shouldTruncate) {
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
    }

    overridesApplied.push(
      `${kind}.mode (${planApplied}): custom without text -> ${socialMode}`
    );
    return Object.freeze({
      mode: socialMode,
      source: 'system_generated',
      text: null,
      ...(kind === 'opening'
        ? { maxSeconds: DEFAULTS.openingMaxSeconds }
        : { allowSocialCta: true })
    });
  }

  // Opcion A: sistema genera hook/CTA orientado a redes sociales o modo explicito valido
  const validModes =
    kind === 'opening'
      ? ['narration', 'hook_social']
      : ['narration', 'social_cta'];

  const resolvedMode =
    normalizedMode === 'auto' ||
    normalizedMode === 'system' ||
    normalizedMode === 'system_generated' ||
    normalizedMode === 'social'
      ? socialMode
      : validModes.includes(normalizedMode)
        ? normalizedMode
        : defaultMode;

  if (
    normalizedMode &&
    ![
      'auto',
      'system',
      'system_generated',
      'social',
      ...validModes
    ].includes(normalizedMode)
  ) {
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
  const basePresets = PRESETS || {};
  const categories = PRESET_CATEGORIES || {};
  const variants = PRESET_VARIANTS || {};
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
    planPolicy.allowedPresetVariants === 'none'
      ? []
      : Array.isArray(planPolicy.allowedPresetVariants)
        ? planPolicy.allowedPresetVariants
        : planPresetPolicy.allowAllVariants ||
            planPresetPolicy.allowedPresetVariants === 'all'
          ? Object.keys(variants)
          : planPresetPolicy.allowedVariants || [];

  const defaultCategory =
    planPresetPolicy.defaultCategory ||
    JOB_SETTINGS_DEFAULTS.fallbackPlanPresetPolicy.defaultCategory;

  const resolvedBasePreset = resolvePresetKey(
    rawPreset || JOB_SETTINGS_DEFAULTS.defaultPresetKey
  );
  const requestedVariantToken = normalizeVariantToken(rawVariant);

  let resolvedVariantKey = null;
  let resolvedCategoryKey = null;

  if (requestedVariantToken) {
    const matchedVariant =
      variants[requestedVariantToken] ||
      variants[requestedVariantToken.replace(/-/g, '_')] ||
      null;

    if (matchedVariant) {
      const candidateVariantKey = matchedVariant.key || requestedVariantToken;
      if (allowedVariants.includes(candidateVariantKey)) {
        resolvedVariantKey = candidateVariantKey;
        resolvedCategoryKey = matchedVariant.category || null;
      } else {
        overridesApplied.push(
          `presetVariant (${planApplied}): ${candidateVariantKey} not allowed on plan -> null`
        );
      }
    } else {
      overridesApplied.push(
        `presetVariant (${planApplied}): ${requestedVariantToken} unknown -> null`
      );
    }
  }

  if (!resolvedCategoryKey) {
    if (rawPreset && categories[normalizeVariantToken(rawPreset)]) {
      resolvedCategoryKey = normalizeVariantToken(rawPreset);
    } else {
      const matchedCat = Object.values(categories).find(
        (cat) => cat.basePreset === resolvedBasePreset
      );
      if (matchedCat) {
        resolvedCategoryKey = matchedCat.key;
      }
    }
  }

  if (!resolvedCategoryKey || !allowedCategories.includes(resolvedCategoryKey)) {
    resolvedCategoryKey = defaultCategory;
  }

  const variantObj = resolvedVariantKey
    ? variants[resolvedVariantKey] || null
    : null;
  const categoryObj = categories[resolvedCategoryKey] || null;

  const presetKey =
    rawPreset && String(rawPreset).trim() !== ''
      ? resolvedBasePreset
      : variantObj?.basePreset &&
          basePresets[resolvePresetKey(variantObj.basePreset)]
        ? resolvePresetKey(variantObj.basePreset)
        : categoryObj?.basePreset &&
            basePresets[resolvePresetKey(categoryObj.basePreset)]
          ? resolvePresetKey(categoryObj.basePreset)
          : resolvedBasePreset;

  return {
    presetCategory: resolvedCategoryKey,
    presetKey: basePresets[presetKey]
      ? presetKey
      : JOB_SETTINGS_DEFAULTS.defaultPresetKey,
    presetVariant: resolvedVariantKey,
    variantVisualStyle: variantObj?.visualStyle || null
  };
}

function buildJobSettings(rawInput = {}, planPolicy = {}, {
  product = rawInput?.meta?.product || rawInput?.product
} = {}) {
  const safeRawInput = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const safePlanPolicy =
    planPolicy && typeof planPolicy === 'object' ? planPolicy : {};
  const overridesApplied = [];
  const warnings = [];

  const rawUserInputs = safeRawInput.userInputs || {};
  const allowCustomScript = Boolean(safePlanPolicy.allowCustomScript);
  const resolvedMode = resolveUserInputMode(
    rawUserInputs.mode ?? safeRawInput.mode,
    {
      allowCustomScript,
      fallback: JOB_SETTINGS_DEFAULTS.defaultMode
    }
  );
  const resolvedRawContent =
    rawUserInputs.rawContent !== undefined && rawUserInputs.rawContent !== null
      ? String(rawUserInputs.rawContent)
      : '';

  const userInputs = Object.freeze({
    ...rawUserInputs,
    mode: resolvedMode,
    rawContent: resolvedRawContent
  });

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

  const isStudioLite = product === 'studio_lite';
  const allowedVisualStyles = isStudioLite
    ? getStudioLiteAllowedVisualStyles(safePlanPolicy.allowedVisualStyles === undefined
      ? PLAN_POLICIES[planApplied] || PLAN_POLICIES.free_trial
      : safePlanPolicy)
    : safePlanPolicy.allowedVisualStyles === 'all'
      ? Object.keys(VISUAL_STYLES || {})
      : safePlanPolicy.allowedVisualStyles || Object.keys(VISUAL_STYLES || {});

  const durationFields = [
    safeRawInput.targetDurationSeconds,
    safeRawInput.durationSec,
    ...(isStudioLite ? [safeRawInput.durationSeconds] : []),
    videoConfig.durationSeconds,
    videoConfig.durationSec,
    meta.targetDurationSeconds,
    userInputs.targetDurationSeconds,
    incomingSettings.durationSeconds,
    userInputs.durationSeconds
  ];
  const rawDuration = pickFirst(...durationFields);
  const requestedDuration =
    rawDuration !== undefined ? Number(rawDuration) : NaN;
  const hasInvalidStudioLiteDuration = isStudioLite && durationFields.some(value => value != null &&
    ((typeof value !== 'number' && typeof value !== 'string') ||
      Number(value) !== requestedDuration || !allowedDurations.includes(requestedDuration)));
  if (hasInvalidStudioLiteDuration) {
    const reason = 'Select one duration allowed by the authenticated plan.';
    throw Object.assign(new Error(reason), {
      code: 'PLAN_POLICY_VIOLATION', statusCode: 403,
      violations: [{ field: 'durationSeconds', code: 'PLAN_DURATION_NOT_ALLOWED', reason }]
    });
  }
  const durationSeconds =
    Number.isFinite(requestedDuration) &&
    allowedDurations.includes(requestedDuration)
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

  const dims = getAspectDimensions(aspectRatio, resolution);

  const rawPresetInput = pickFirst(
    userInputs.preset,
    safeRawInput.preset,
    userInputs.presetCategory,
    safeRawInput.presetCategory,
    videoConfig.preset,
    meta.preset,
    incomingSettings.presetKey,
    JOB_SETTINGS_DEFAULTS.defaultPresetKey
  );
  const rawVariantInput = pickFirst(
    userInputs.presetVariant,
    safeRawInput.presetVariant,
    videoConfig.presetVariant,
    meta.presetVariant,
    incomingSettings.presetVariant,
    null
  );

  const { presetCategory, presetKey, presetVariant, variantVisualStyle } =
    resolvePresetAndVariantForPlan({
      rawPreset: rawPresetInput,
      rawVariant: rawVariantInput,
      planApplied,
      planPolicy: safePlanPolicy,
      overridesApplied
    });

  const visualStyleInputs = [
    safeRawInput.visualStyle,
    userInputs.visualStyle,
    videoConfig.visualStyle,
    incomingSettings.visualStyle,
    meta.visualStyle
  ];
  const rawVisualStyle = isStudioLite
    ? visualStyleInputs.find(value => value !== undefined && value !== null)
    : pickFirst(...visualStyleInputs, variantVisualStyle);
  const requestedVisualStyle = isStudioLite
    ? resolveStudioLiteVisualStyleKey(rawVisualStyle ?? JOB_SETTINGS_DEFAULTS.defaultVisualStyle)
    : rawVisualStyle;
  if (isStudioLite && !allowedVisualStyles.includes(requestedVisualStyle)) {
    throw Object.assign(new Error('Visual format is unavailable for this Studio Lite plan.'), {
      code: 'PLAN_POLICY_VIOLATION', statusCode: 403
    });
  }
  const visualStyle = allowedVisualStyles.includes(requestedVisualStyle)
    ? requestedVisualStyle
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
  const normalizedCandidateMode = rawMediaMode
    ? normalizeMediaMode(rawMediaMode, JOB_SETTINGS_DEFAULTS.defaultMediaMode)
    : undefined;
  const mediaMode = product === 'studio_lite'
    ? requireStudioLiteMediaMode(safeRawInput, safePlanPolicy)
    : normalizedCandidateMode && allowedMediaModes.includes(normalizedCandidateMode)
      ? normalizedCandidateMode
      : (safePlanPolicy.defaultMediaMode ??
        allowedMediaModes[0] ??
        JOB_SETTINGS_DEFAULTS.defaultMediaMode);
  if (rawMediaMode && rawMediaMode !== mediaMode) {
    overridesApplied.push(`mediaMode: ${rawMediaMode} -> ${mediaMode}`);
  }

  const studioLiteVoice = product === 'studio_lite'
    ? resolveStudioLiteVoiceSelection(safeRawInput, safePlanPolicy.key || 'free_trial')
    : null;
  const resolvedLanguage = studioLiteVoice?.language ?? pickFirst(
    safeRawInput.language,
    userInputs.language,
    incomingSettings.language,
    meta.language,
    voiceConfig.language,
    JOB_SETTINGS_DEFAULTS.defaultLanguage
  );
  const resolvedVoiceId = studioLiteVoice?.id ||
    pickFirst(
      safeRawInput.voiceId,
      userInputs.voiceId,
      voiceConfig.voiceId,
      incomingSettings.voiceId
    ) || null;
  const selectedSubtitleStyle = pickFirst(
    safeRawInput.subtitles?.styleKey,
    incomingSettings.subtitles?.styleKey,
    videoConfig.subtitles?.styleKey,
    userInputs.subtitleStyleKey,
    safeRawInput.subtitleStyle,
    videoConfig.subtitleStyle,
    meta.subtitleStyle,
    'auto'
  );
  const resolvedMusicTrackKey =
    pickFirst(
      safeRawInput.music?.trackKey,
      incomingSettings.music?.trackKey,
      userInputs.musicTrackKey,
      musicConfig.track,
      musicConfig.trackKey
    ) || null;
  const studioLiteMusic = isStudioLite
    ? resolveStudioLiteMusicSelection(safeRawInput, presetKey, planApplied) : null;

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
  const studioLiteNarration = isStudioLite ? resolveStudioLiteNarrationSelection(safeRawInput, {
    allowCustom: allowCustomNarrationHooks,
    allowCta: safePlanPolicy.allowCustomOutroCta ?? allowCustomNarrationHooks,
    hookLimit: safePlanPolicy.maxCustomHookLength ?? HOOK_MAX_LENGTH_MAP[planApplied],
    ctaLimit: safePlanPolicy.maxCustomOutroLength ?? OUTRO_MAX_LENGTH_MAP[planApplied]
  }) : null;

  const opening = resolveNarrationBlock({
    kind: 'opening',
    rawMode: studioLiteNarration ? studioLiteNarration.openingMode : pickFirst(
      safeRawInput.openingMode,
      userInputs.openingMode,
      safeRawInput.hookMode,
      userInputs.hookMode,
      incomingSettings.narration?.opening?.mode,
      inferBlockModeFromNarrationMode(rawNarrationMode, 'opening')
    ),
    customText: studioLiteNarration ? studioLiteNarration.hook : pickFirst(
      safeRawInput.customNarrationHook,
      userInputs.customNarrationHook,
      videoConfig.customNarrationHook,
      meta.customNarrationHook,
      safeRawInput.introHookText,
      userInputs.introHookText,
      userInputs.hook,
      safeRawInput.hook,
      incomingSettings.narration?.opening?.text
    ),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    preserveCustomText: isStudioLite,
    overridesApplied
  });

  const closing = resolveNarrationBlock({
    kind: 'closing',
    rawMode: studioLiteNarration ? studioLiteNarration.closingMode : pickFirst(
      safeRawInput.closingMode,
      userInputs.closingMode,
      safeRawInput.ctaMode,
      userInputs.ctaMode,
      incomingSettings.narration?.closing?.mode,
      inferBlockModeFromNarrationMode(rawNarrationMode, 'closing')
    ),
    customText: studioLiteNarration ? studioLiteNarration.cta : pickFirst(
      safeRawInput.customOutroCta,
      userInputs.customOutroCta,
      videoConfig.customOutroCta,
      meta.customOutroCta,
      safeRawInput.outroText,
      userInputs.outroText,
      userInputs.cta,
      safeRawInput.cta,
      incomingSettings.narration?.closing?.text
    ),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    preserveCustomText: isStudioLite,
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
    ...(studioLiteVoice ? { voiceKey: studioLiteVoice.key } : {}),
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
    subtitles: Object.freeze(product === 'studio_lite'
      ? selectStudioLiteSubtitles(safeRawInput, safePlanPolicy.key || 'free_trial')
      : {
      enabled: selectedSubtitleStyle !== 'none' && (
        pickFirst(
          safeRawInput.subtitles?.enabled,
          incomingSettings.subtitles?.enabled,
          safeRawInput.subtitlesEnabled,
          videoConfig.subtitlesEnabled,
          typeof videoConfig.subtitles === 'boolean' ? videoConfig.subtitles : undefined,
          videoConfig.subtitles?.enabled,
          userInputs.subtitles
        ) ?? true),
      styleKey: selectedSubtitleStyle,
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
      mode: safeRawInput.music?.mode ?? incomingSettings.music?.mode,
      trackKey: resolvedMusicTrackKey,
      ...studioLiteMusic,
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
    userInputs: studioLiteNarration?.mode
      ? { ...userInputs, narrationMode: studioLiteNarration.mode } : userInputs,
    mode: resolvedMode,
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
