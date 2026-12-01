// server/config/params/validateJobAgainstPlanPolicy.js
const {
  GLOBALS,
  PLAN_POLICIES,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PLAN_PRESET_POLICIES,
  VISUAL_STYLES,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN
} = require('../globals');

const GLOBAL_POLICY_VALIDATION =
  GLOBALS && typeof GLOBALS.POLICY_VALIDATION_DEFAULTS === 'object'
    ? GLOBALS.POLICY_VALIDATION_DEFAULTS
    : {};

const FREE_TRIAL_POLICY = PLAN_POLICIES?.free_trial || {};

const POLICY_VALIDATION_DEFAULTS = {
  defaultPlanKey: GLOBAL_POLICY_VALIDATION.defaultPlanKey || 'free_trial',
  defaultDurationSeconds:
    GLOBAL_POLICY_VALIDATION.defaultDurationSeconds ??
    FREE_TRIAL_POLICY.defaultDurationSeconds ??
    30,
  defaultAspectRatio:
    GLOBAL_POLICY_VALIDATION.defaultAspectRatio ||
    FREE_TRIAL_POLICY.defaultAspectRatio ||
    '9:16',
  defaultResolution:
    GLOBAL_POLICY_VALIDATION.defaultResolution ||
    FREE_TRIAL_POLICY.defaultResolution ||
    '720p',
  defaultMediaMode:
    GLOBAL_POLICY_VALIDATION.defaultMediaMode ||
    FREE_TRIAL_POLICY.defaultMediaMode ||
    'static_only',
  defaultMaxMotionImagesPerVideo:
    GLOBAL_POLICY_VALIDATION.defaultMaxMotionImagesPerVideo ??
    FREE_TRIAL_POLICY.maxMotionImagesPerVideo ??
    0,
  customScriptMode: GLOBAL_POLICY_VALIDATION.customScriptMode || 'script',
  fallbackAllowedMode: GLOBAL_POLICY_VALIDATION.fallbackAllowedMode || 'idea',
  allowedCustomNarrationModes:
    GLOBAL_POLICY_VALIDATION.allowedCustomNarrationModes || ['custom'],
  allowedCustomNarrationSources:
    GLOBAL_POLICY_VALIDATION.allowedCustomNarrationSources || ['user_provided'],
  allowedCustomNarrationSummary:
    GLOBAL_POLICY_VALIDATION.allowedCustomNarrationSummary ||
    'system_generated or none',
  hookMaxLengthByPlan: {
    free_trial: 0,
    pay_per_video: 150,
    pro: 220,
    unlimited: 220,
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_POLICY_VALIDATION.hookMaxLengthByPlan || {})
  },
  outroMaxLengthByPlan: {
    free_trial: 0,
    pay_per_video: 150,
    pro: 220,
    unlimited: 220,
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_POLICY_VALIDATION.outroMaxLengthByPlan || {})
  }
};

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

function validateJobAgainstPlanPolicy({
  settings = {},
  capabilities = {},
  planPolicy = {},
  rawInput = {}
} = {}) {
  const safeSettings = settings && typeof settings === 'object' ? settings : {};
  const safeCapabilities =
    capabilities && typeof capabilities === 'object' ? capabilities : {};
  const safePolicy =
    planPolicy && typeof planPolicy === 'object' ? planPolicy : {};
  const safeInput = rawInput && typeof rawInput === 'object' ? rawInput : {};

  const violations = [];
  const defaultPlanKey = POLICY_VALIDATION_DEFAULTS.defaultPlanKey;
  const planKey =
    safeSettings.planApplied || safePolicy.planKey || defaultPlanKey;

  const presetPoliciesMap = PLAN_PRESET_POLICIES || {};
  const presetPolicy =
    presetPoliciesMap[planKey] || presetPoliciesMap[defaultPlanKey] || {};

  const allowedDurations = Array.isArray(safePolicy.allowedDurations)
    ? safePolicy.allowedDurations
    : Array.isArray(safePolicy.allowedDurationsSec)
      ? safePolicy.allowedDurationsSec
      : [POLICY_VALIDATION_DEFAULTS.defaultDurationSeconds];

  if (!allowedDurations.includes(Number(safeSettings.durationSeconds))) {
    violations.push({
      field: 'settings.durationSeconds',
      actual: safeSettings.durationSeconds,
      allowed: allowedDurations,
      reason: `Duration ${safeSettings.durationSeconds}s is not allowed on plan ${planKey}`
    });
  }

  const allowedAspectRatios = Array.isArray(safePolicy.allowedAspectRatios)
    ? safePolicy.allowedAspectRatios
    : [POLICY_VALIDATION_DEFAULTS.defaultAspectRatio];

  if (!allowedAspectRatios.includes(safeSettings.aspectRatio)) {
    violations.push({
      field: 'settings.aspectRatio',
      actual: safeSettings.aspectRatio,
      allowed: allowedAspectRatios,
      reason: `Aspect ratio ${safeSettings.aspectRatio} is not allowed on plan ${planKey}`
    });
  }

  const allowedResolutions = Array.isArray(safePolicy.allowedResolutions)
    ? safePolicy.allowedResolutions
    : [POLICY_VALIDATION_DEFAULTS.defaultResolution];

  if (!allowedResolutions.includes(safeSettings.resolution)) {
    violations.push({
      field: 'settings.resolution',
      actual: safeSettings.resolution,
      allowed: allowedResolutions,
      reason: `Resolution ${safeSettings.resolution} is not allowed on plan ${planKey}`
    });
  }

  const allowedMediaModes =
    safePolicy.allowedMediaModes === 'all'
      ? ALL_MEDIA_MODES
      : Array.isArray(safePolicy.allowedMediaModes)
        ? safePolicy.allowedMediaModes
        : [POLICY_VALIDATION_DEFAULTS.defaultMediaMode];

  if (!allowedMediaModes.includes(safeSettings.mediaMode)) {
    violations.push({
      field: 'settings.mediaMode',
      actual: safeSettings.mediaMode,
      allowed: allowedMediaModes,
      reason: `Media mode ${safeSettings.mediaMode} is not allowed on plan ${planKey}`
    });
  }

  const maxMotionImages = Number(
    safePolicy.maxMotionImagesPerVideo ??
    POLICY_VALIDATION_DEFAULTS.defaultMaxMotionImagesPerVideo
  );
  const actualMotionImages = Number(
    safeCapabilities.maxMotionImagesPerVideo ?? 0
  );

  if (actualMotionImages > maxMotionImages) {
    violations.push({
      field: 'capabilities.maxMotionImagesPerVideo',
      actual: safeCapabilities.maxMotionImagesPerVideo,
      maxAllowed: maxMotionImages,
      reason: `Motion images limit ${safeCapabilities.maxMotionImagesPerVideo} exceeds plan ${planKey}`
    });
  }

  const categories = PRESET_CATEGORIES || {};
  const variants = PRESET_VARIANTS || {};
  const visualStylesMap = VISUAL_STYLES || {};

  const allowedCategories =
    safePolicy.allowedPresetCategories ||
    (presetPolicy.allowAllCategories
      ? Object.keys(categories)
      : presetPolicy.allowedCategories || []);

  if (
    safeSettings.presetCategory &&
    Array.isArray(allowedCategories) &&
    allowedCategories.length > 0 &&
    !allowedCategories.includes(safeSettings.presetCategory)
  ) {
    violations.push({
      field: 'settings.presetCategory',
      actual: safeSettings.presetCategory,
      allowed: allowedCategories,
      reason: `Preset category ${safeSettings.presetCategory} is not allowed on plan ${planKey}`
    });
  }

  const allowedVariants =
    safePolicy.allowedPresetVariants ||
    (presetPolicy.allowAllVariants
      ? Object.keys(variants)
      : presetPolicy.allowedVariants || []);

  if (
    safeSettings.presetVariant &&
    Array.isArray(allowedVariants) &&
    allowedVariants.length > 0 &&
    !allowedVariants.includes(safeSettings.presetVariant)
  ) {
    violations.push({
      field: 'settings.presetVariant',
      actual: safeSettings.presetVariant,
      allowed: allowedVariants,
      reason: `Preset variant ${safeSettings.presetVariant} is not allowed on plan ${planKey}`
    });
  }

  const allowedVisualStyles =
    safePolicy.allowedVisualStyles === 'all'
      ? Object.keys(visualStylesMap)
      : Array.isArray(safePolicy.allowedVisualStyles)
        ? safePolicy.allowedVisualStyles
        : Object.keys(visualStylesMap);

  if (
    safeSettings.visualStyle &&
    !allowedVisualStyles.includes(safeSettings.visualStyle)
  ) {
    violations.push({
      field: 'settings.visualStyle',
      actual: safeSettings.visualStyle,
      allowed: allowedVisualStyles,
      reason: `Visual style ${safeSettings.visualStyle} is not allowed on plan ${planKey}`
    });
  }

  const allowCustomHooks = Boolean(safeCapabilities.allowCustomNarrationHooks);
  const opening = safeSettings.narration?.opening || {};
  const closing = safeSettings.narration?.closing || {};

  for (const [blockName, block] of [
    ['opening', opening],
    ['closing', closing]
  ]) {
    const isCustomMode =
      POLICY_VALIDATION_DEFAULTS.allowedCustomNarrationModes.includes(
        block.mode
      );
    const isUserSource =
      POLICY_VALIDATION_DEFAULTS.allowedCustomNarrationSources.includes(
        block.source
      );

    if (isCustomMode || isUserSource) {
      if (!allowCustomHooks) {
        violations.push({
          field: `settings.narration.${blockName}`,
          actual: { mode: block.mode, source: block.source },
          allowed: POLICY_VALIDATION_DEFAULTS.allowedCustomNarrationSummary,
          reason: `Custom ${blockName} narration is not allowed on plan ${planKey}`
        });
      }
      const lengthMap =
        blockName === 'closing'
          ? POLICY_VALIDATION_DEFAULTS.outroMaxLengthByPlan
          : POLICY_VALIDATION_DEFAULTS.hookMaxLengthByPlan;
      const maxCustomLen = lengthMap[planKey] ?? 0;
      const textLen = String(block.text || '').trim().length;
      if (textLen > maxCustomLen) {
        violations.push({
          field: `settings.narration.${blockName}.text`,
          actualLength: textLen,
          maxAllowedLength: maxCustomLen,
          reason: `Custom ${blockName} text exceeds max length (${maxCustomLen}) on plan ${planKey}`
        });
      }
    }
  }

  if (
    safeInput?.mode === POLICY_VALIDATION_DEFAULTS.customScriptMode &&
    !safePolicy.allowCustomScript
  ) {
    violations.push({
      field: 'mode',
      actual: safeInput.mode,
      allowed: POLICY_VALIDATION_DEFAULTS.fallbackAllowedMode,
      reason: `Custom script mode is not allowed on plan ${planKey}`
    });
  }

  if (
    safeInput?.adminOverrides &&
    Object.keys(safeInput.adminOverrides).length > 0 &&
    !safePolicy.allowCustomOverrides
  ) {
    violations.push({
      field: 'adminOverrides',
      actual: Object.keys(safeInput.adminOverrides),
      allowed: [],
      reason: `Custom overrides are not allowed on plan ${planKey}`
    });
  }

  if (
    safePolicy.watermarkRequired === true &&
    safeSettings.watermark?.enabled === false
  ) {
    violations.push({
      field: 'settings.watermark.enabled',
      actual: false,
      expected: true,
      reason: `Watermark cannot be disabled on plan ${planKey}`
    });
  }

  return {
    valid: violations.length === 0,
    plan: planKey,
    violations
  };
}

module.exports = { validateJobAgainstPlanPolicy };
