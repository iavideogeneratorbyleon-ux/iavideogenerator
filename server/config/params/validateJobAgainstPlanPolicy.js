// server/config/params/validateJobAgainstPlanPolicy.js
const {
  PLAN_POLICIES,
  PLAN_PRESET_POLICIES,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  POLICY_VALIDATION_DEFAULTS: GLOBAL_VALIDATION_DEFAULTS,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN,
  VOICE_CATALOG,
  resolvePresetKey,
  resolvePresetVariant
} = require('../globals');
const { normalizeKey, resolveUserInputMode } = require('../../utils/sharedHelpers');
const presetParams = require('./presetParams');
const { resolveStudioLiteVoiceSelection } = require('./voiceAndScriptParams');
const {
  normalizeVisualStyleKey,
  resolveStudioLiteVisualStyleKey,
  normalizeVisualMediaModeKey,
  requireStudioLiteMediaMode
} = require('./visualFormatParams');

const VALIDATION_DEFAULTS = {
  defaultPlanKey: GLOBAL_VALIDATION_DEFAULTS?.defaultPlanKey || 'free_trial',
  defaultDurationSeconds:
    GLOBAL_VALIDATION_DEFAULTS?.defaultDurationSeconds ?? 30,
  defaultAspectRatio: GLOBAL_VALIDATION_DEFAULTS?.defaultAspectRatio || '9:16',
  defaultResolution: GLOBAL_VALIDATION_DEFAULTS?.defaultResolution || '720p',
  defaultMediaMode: GLOBAL_VALIDATION_DEFAULTS?.defaultMediaMode || 'static_only',
  defaultMaxMotionImagesPerVideo:
    GLOBAL_VALIDATION_DEFAULTS?.defaultMaxMotionImagesPerVideo ?? 0,
  customScriptMode: GLOBAL_VALIDATION_DEFAULTS?.customScriptMode || 'custom_script',
  fallbackAllowedMode:
    GLOBAL_VALIDATION_DEFAULTS?.fallbackAllowedMode || 'idea',
  allowedCustomNarrationModes: Array.isArray(
    GLOBAL_VALIDATION_DEFAULTS?.allowedCustomNarrationModes
  )
    ? [...GLOBAL_VALIDATION_DEFAULTS.allowedCustomNarrationModes]
    : ['custom'],
  allowedCustomNarrationSources: Array.isArray(
    GLOBAL_VALIDATION_DEFAULTS?.allowedCustomNarrationSources
  )
    ? [...GLOBAL_VALIDATION_DEFAULTS.allowedCustomNarrationSources]
    : ['user_provided'],
  allowedCustomNarrationSummary:
    GLOBAL_VALIDATION_DEFAULTS?.allowedCustomNarrationSummary ||
    'system_generated or none',
  hookMaxLengthByPlan: {
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_VALIDATION_DEFAULTS?.hookMaxLengthByPlan || {})
  },
  outroMaxLengthByPlan: {
    ...(CUSTOM_HOOK_MAX_LENGTH_BY_PLAN || {}),
    ...(GLOBAL_VALIDATION_DEFAULTS?.outroMaxLengthByPlan || {})
  }
};

function createValidationError(code, field, message, details = {}) {
  return {
    code,
    field,
    message,
    ...details
  };
}

function normalizePresetKeySafe(rawPreset) {
  if (!rawPreset) return '';
  if (typeof presetParams?.normalizePresetKey === 'function') {
    return presetParams.normalizePresetKey(rawPreset);
  }
  if (typeof resolvePresetKey === 'function') {
    return resolvePresetKey(rawPreset);
  }
  return String(rawPreset).trim().toLowerCase();
}

function normalizePlanKey(planKey) {
  const defaultKey = VALIDATION_DEFAULTS.defaultPlanKey;
  return normalizeKey(planKey, {}, PLAN_POLICIES || {}, defaultKey);
}

function resolvePlanPolicy(planKey) {
  const normalizedPlan = normalizePlanKey(planKey);
  const defaultKey = VALIDATION_DEFAULTS.defaultPlanKey;
  const basePolicy =
    PLAN_POLICIES?.[normalizedPlan] || PLAN_POLICIES?.[defaultKey] || {};
  const presetPolicy =
    PLAN_PRESET_POLICIES?.[normalizedPlan] ||
    PLAN_PRESET_POLICIES?.[defaultKey] ||
    {};

  return {
    normalizedPlan,
    policy: basePolicy,
    presetPolicy
  };
}

function isListAllowed(allowedList, value, normalizer = (v) => v) {
  if (allowedList === 'all') return true;
  if (!Array.isArray(allowedList)) return false;
  const target = normalizer(value);
  return allowedList.map((item) => normalizer(item)).includes(target);
}

function resolveVariantKeySafe(rawVariant) {
  if (!rawVariant) return '';
  if (typeof presetParams?.resolveVariantKey === 'function') {
    const fromPresetParams = presetParams.resolveVariantKey(rawVariant);
    if (fromPresetParams) return fromPresetParams;
  }
  if (typeof resolvePresetVariant === 'function') {
    const fromGlobals = resolvePresetVariant(rawVariant);
    if (fromGlobals) return fromGlobals;
  }
  return normalizeKey(rawVariant, {}, PRESET_VARIANTS || {}, '');
}

function doesVariantMatchPresetOrCategory({
  variantDef,
  normalizedPreset,
  categoryKey
}) {
  if (!variantDef) return true;

  const variantBasePreset = variantDef.basePreset
    ? normalizePresetKeySafe(variantDef.basePreset)
    : '';
  const variantCategory = variantDef.category
    ? normalizeKey(variantDef.category, {}, {}, '')
    : '';

  const categoryMatch =
    !categoryKey || !variantCategory || variantCategory === categoryKey;

  if (!normalizedPreset) {
    return categoryMatch;
  }

  if (variantBasePreset === normalizedPreset) {
    return categoryMatch;
  }

  const categoriesForPreset = Object.values(PRESET_CATEGORIES || {})
    .filter((cat) => normalizePresetKeySafe(cat?.basePreset) === normalizedPreset)
    .map((cat) => normalizeKey(cat?.key, {}, {}, ''));

  const belongsToPresetCategory =
    variantCategory && categoriesForPreset.includes(variantCategory);

  return Boolean(belongsToPresetCategory && categoryMatch);
}

function findVoiceMeta({ voiceKey = null, voiceId = null } = {}) {
  const catalog = VOICE_CATALOG || {};
  const entries = Object.entries(catalog);

  if (voiceKey) {
    const cleanedKey = String(voiceKey).trim();
    if (catalog[cleanedKey]) {
      return { key: cleanedKey, ...catalog[cleanedKey] };
    }
    const foundByKey = entries.find(
      ([k, v]) =>
        k === cleanedKey ||
        v?.name === cleanedKey ||
        v?.voiceName === cleanedKey
    );
    if (foundByKey) {
      return { key: foundByKey[0], ...foundByKey[1] };
    }
  }

  if (voiceId) {
    const cleanedId = String(voiceId).trim();
    const foundById = entries.find(
      ([k, v]) => v?.id === cleanedId || k === cleanedId
    );
    if (foundById) {
      return { key: foundById[0], ...foundById[1] };
    }
  }

  return null;
}

function validateJobAgainstPlanPolicy(jobInput = {}, { planKey = null, product = null } = {}) {
  const rawObj = jobInput && typeof jobInput === 'object' ? jobInput : {};
  const nestedSettings =
    rawObj.settings && typeof rawObj.settings === 'object'
      ? rawObj.settings
      : {};

  const effectivePlan =
    planKey ||
    rawObj.userPlan ||
    rawObj.planKey ||
    rawObj.plan ||
    nestedSettings.planApplied ||
    VALIDATION_DEFAULTS.defaultPlanKey;

  const { normalizedPlan, policy, presetPolicy } =
    resolvePlanPolicy(effectivePlan);
  const errors = [];

  // 1. Duration validation
  const allowedDurations =
    Array.isArray(policy.allowedDurationsSec) &&
    policy.allowedDurationsSec.length > 0
      ? policy.allowedDurationsSec
      : Array.isArray(policy.allowedDurations) &&
          policy.allowedDurations.length > 0
        ? policy.allowedDurations
        : [
            policy.defaultDurationSeconds ??
              VALIDATION_DEFAULTS.defaultDurationSeconds
          ];

  const durationCandidate =
    rawObj.durationSeconds !== undefined && rawObj.durationSeconds !== null
      ? rawObj.durationSeconds
      : nestedSettings.durationSeconds;

  if (durationCandidate !== undefined && durationCandidate !== null) {
    const durationNum = Number(durationCandidate);
    if (
      !Number.isFinite(durationNum) ||
      !allowedDurations.includes(durationNum)
    ) {
      errors.push(
        createValidationError(
          'PLAN_DURATION_NOT_ALLOWED',
          'durationSeconds',
          `Duration ${durationCandidate}s is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: durationCandidate,
            allowed: allowedDurations
          }
        )
      );
    }
  }

  // 2. Aspect ratio validation
  const allowedRatios =
    Array.isArray(policy.allowedAspectRatios) &&
    policy.allowedAspectRatios.length > 0
      ? policy.allowedAspectRatios
      : [policy.defaultAspectRatio || VALIDATION_DEFAULTS.defaultAspectRatio];

  const aspectCandidate = rawObj.aspectRatio || nestedSettings.aspectRatio;
  if (aspectCandidate) {
    const ratio = String(aspectCandidate).trim();
    if (!allowedRatios.includes(ratio)) {
      errors.push(
        createValidationError(
          'PLAN_ASPECT_RATIO_NOT_ALLOWED',
          'aspectRatio',
          `Aspect ratio '${ratio}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: ratio,
            allowed: allowedRatios
          }
        )
      );
    }
  }

  // 3. Resolution validation
  const allowedResolutions =
    Array.isArray(policy.allowedResolutions) &&
    policy.allowedResolutions.length > 0
      ? policy.allowedResolutions
      : [policy.defaultResolution || VALIDATION_DEFAULTS.defaultResolution];

  const resolutionCandidate = rawObj.resolution || nestedSettings.resolution;
  if (resolutionCandidate) {
    const res = String(resolutionCandidate).trim().toLowerCase();
    if (!allowedResolutions.map((r) => String(r).toLowerCase()).includes(res)) {
      errors.push(
        createValidationError(
          'PLAN_RESOLUTION_NOT_ALLOWED',
          'resolution',
          `Resolution '${resolutionCandidate}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: resolutionCandidate,
            allowed: allowedResolutions
          }
        )
      );
    }
  }

  // 4. Visual style validation
  const isStudioLite = product === 'studio_lite';
  const normalizeStyle = isStudioLite ? resolveStudioLiteVisualStyleKey : normalizeVisualStyleKey;
  const visualStyleCandidate = isStudioLite
    ? rawObj.visualStyle ?? nestedSettings.visualStyle
    : rawObj.visualStyle || nestedSettings.visualStyle;
  if (isStudioLite ? visualStyleCandidate != null : visualStyleCandidate) {
    const normalizedStyle = normalizeStyle(visualStyleCandidate);
    if (!normalizedStyle || !isListAllowed(policy.allowedVisualStyles, normalizedStyle, normalizeStyle)) {
      errors.push(
        createValidationError(
          'PLAN_VISUAL_STYLE_NOT_ALLOWED',
          'visualStyle',
          `Visual style '${normalizedStyle ?? visualStyleCandidate}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: normalizedStyle ?? visualStyleCandidate,
            allowed: policy.allowedVisualStyles
          }
        )
      );
    }
  }

  // 5. Media mode & motion image count validation
  const rawMediaMode =
    rawObj.mediaMode ||
    rawObj.visualMediaMode ||
    nestedSettings.mediaMode ||
    policy.defaultMediaMode ||
    VALIDATION_DEFAULTS.defaultMediaMode;
  const normalizedMediaMode = normalizeVisualMediaModeKey(rawMediaMode);

  if (product === 'studio_lite') {
    try {
      requireStudioLiteMediaMode(rawObj, policy);
    } catch (error) {
      errors.push(createValidationError(
        error.violations?.[0]?.code || error.code,
        'mediaMode', error.message
      ));
    }
  } else if (
    rawObj.mediaMode ||
    rawObj.visualMediaMode ||
    nestedSettings.mediaMode
  ) {
    if (
      !isListAllowed(
        policy.allowedMediaModes,
        normalizedMediaMode,
        normalizeVisualMediaModeKey
      )
    ) {
      errors.push(
        createValidationError(
          'PLAN_MEDIA_MODE_NOT_ALLOWED',
          'mediaMode',
          `Media mode '${normalizedMediaMode}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: normalizedMediaMode,
            allowed: policy.allowedMediaModes
          }
        )
      );
    }
  }

  const maxMotionImages =
    policy.maxMotionImagesPerVideo !== undefined
      ? policy.maxMotionImagesPerVideo
      : VALIDATION_DEFAULTS.defaultMaxMotionImagesPerVideo;

  if (
    maxMotionImages !== null &&
    Number.isFinite(Number(rawObj.requestedMotionImages)) &&
    Number(rawObj.requestedMotionImages) > Number(maxMotionImages)
  ) {
    errors.push(
      createValidationError(
        'PLAN_MOTION_IMAGE_LIMIT_EXCEEDED',
        'requestedMotionImages',
        `Requested ${rawObj.requestedMotionImages} motion images exceeds limit (${maxMotionImages}) for plan '${normalizedPlan}'.`,
        {
          requested: Number(rawObj.requestedMotionImages),
          maxAllowed: Number(maxMotionImages)
        }
      )
    );
  }

  // 6. Preset, preset category & preset variant validation
  const presetCandidate =
    rawObj.preset || nestedSettings.presetKey || nestedSettings.preset || null;
  const normalizedPreset = presetCandidate
    ? normalizePresetKeySafe(presetCandidate)
    : null;

  if (normalizedPreset) {
    const allowedPresets = presetParams.getAllowedPresetsForProduct(policy.allowedPresets, product);
    if (
      !isListAllowed(
        allowedPresets,
        normalizedPreset,
        normalizePresetKeySafe
      )
    ) {
      errors.push(
        createValidationError(
          'PLAN_PRESET_NOT_ALLOWED',
          'preset',
          `Preset '${normalizedPreset}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: normalizedPreset,
            allowed: allowedPresets
          }
        )
      );
    }
  }

  const categoryCandidate =
    rawObj.presetCategory || nestedSettings.presetCategory || null;
  const normalizedCategory = categoryCandidate
    ? normalizeKey(categoryCandidate, {}, {}, '')
    : '';

  if (
    normalizedCategory &&
    !presetPolicy.allowAllCategories &&
    Array.isArray(presetPolicy.allowedCategories)
  ) {
    if (!presetPolicy.allowedCategories.includes(normalizedCategory)) {
      errors.push(
        createValidationError(
          'PLAN_PRESET_CATEGORY_NOT_ALLOWED',
          'presetCategory',
          `Preset category '${normalizedCategory}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: normalizedCategory,
            allowed: presetPolicy.allowedCategories
          }
        )
      );
    }
  }

  const rawVariant =
    rawObj.presetVariant ||
    rawObj.variant ||
    nestedSettings.presetVariant ||
    null;
  if (rawVariant) {
    const resolvedVar = resolveVariantKeySafe(rawVariant);
    const variantDef =
      PRESET_VARIANTS && typeof PRESET_VARIANTS === 'object'
        ? PRESET_VARIANTS[resolvedVar] || null
        : null;

    if (
      policy.allowedPresetVariants === 'none' ||
      (!presetPolicy.allowAllVariants &&
        Array.isArray(presetPolicy.allowedVariants) &&
        !presetPolicy.allowedVariants.includes(resolvedVar))
    ) {
      errors.push(
        createValidationError(
          'PLAN_PRESET_VARIANT_NOT_ALLOWED',
          'presetVariant',
          `Preset variant '${resolvedVar}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: resolvedVar,
            allowed:
              policy.allowedPresetVariants === 'none'
                ? []
                : presetPolicy.allowedVariants || []
          }
        )
      );
    } else if (
      variantDef &&
      (normalizedPreset || normalizedCategory) &&
      !doesVariantMatchPresetOrCategory({
        variantDef,
        normalizedPreset,
        categoryKey: normalizedCategory
      })
    ) {
      errors.push(
        createValidationError(
          'PRESET_VARIANT_BASE_MISMATCH',
          'presetVariant',
          `Preset variant '${resolvedVar}' does not belong to base preset '${normalizedPreset || normalizedCategory}'.`,
          {
            requestedVariant: resolvedVar,
            requestedPreset: normalizedPreset || null,
            requestedCategory: normalizedCategory || null,
            expectedBasePreset: variantDef.basePreset
              ? normalizePresetKeySafe(variantDef.basePreset)
              : null,
            expectedCategory: variantDef.category || null
          }
        )
      );
    }
  }

  // 7. Voice tier validation
  const voiceKeyCandidate = rawObj.voiceKey || null;
  const voiceIdCandidate = rawObj.voiceId || nestedSettings.voiceId || null;
  if (isStudioLite) {
    try {
      resolveStudioLiteVoiceSelection(rawObj.rawInput ?? rawObj, normalizedPlan);
    } catch (error) {
      const issue = error.violations?.[0];
      if (!issue) throw error;
      errors.push(createValidationError(issue.code, issue.field, issue.reason));
    }
  } else if (voiceKeyCandidate || voiceIdCandidate) {
    const voiceMeta = findVoiceMeta({
      voiceKey: voiceKeyCandidate,
      voiceId: voiceIdCandidate
    });
    if (voiceMeta && voiceMeta.tier === 'pro' && !policy.allowProVoices) {
      errors.push(
        createValidationError(
          'PLAN_PRO_VOICE_NOT_ALLOWED',
          'voiceKey',
          `Pro voice '${voiceMeta.key}' is not allowed for plan '${normalizedPlan}'.`,
          {
            requested: voiceMeta.key,
            tier: voiceMeta.tier,
            allowProVoices: Boolean(policy.allowProVoices)
          }
        )
      );
    }
  }

  // 8. Custom script & custom overrides validation
  const mode = resolveUserInputMode(rawObj.mode || nestedSettings.mode);
  if (
    mode === VALIDATION_DEFAULTS.customScriptMode &&
    !policy.allowCustomScript
  ) {
    errors.push(
      createValidationError(
        'PLAN_CUSTOM_SCRIPT_NOT_ALLOWED',
        'mode',
        `Custom script mode is not allowed for plan '${normalizedPlan}'.`,
        {
          requested: mode,
          allowedMode: VALIDATION_DEFAULTS.fallbackAllowedMode
        }
      )
    );
  }

  if (rawObj.customOverrides && !policy.allowCustomOverrides) {
    errors.push(
      createValidationError(
        'PLAN_CUSTOM_OVERRIDES_NOT_ALLOWED',
        'customOverrides',
        `Custom parameter overrides are not allowed for plan '${normalizedPlan}'.`
      )
    );
  }

  // 9. Custom hook & custom outro CTA validation
  const customHook =
    typeof rawObj.customHook === 'string' ? rawObj.customHook.trim() : '';
  const customOutro =
    typeof rawObj.customOutroCta === 'string'
      ? rawObj.customOutroCta.trim()
      : typeof rawObj.customOutro === 'string'
        ? rawObj.customOutro.trim()
        : '';

  const maxHookLen =
    policy.maxCustomHookLength ??
    VALIDATION_DEFAULTS.hookMaxLengthByPlan[normalizedPlan] ??
    0;

  if (customHook.length > 0) {
    if (!policy.allowCustomNarrationHooks || maxHookLen <= 0) {
      errors.push(
        createValidationError(
          'PLAN_CUSTOM_HOOK_NOT_ALLOWED',
          'customHook',
          `Custom narration hooks are not allowed for plan '${normalizedPlan}'.`,
          {
            allowedModes: VALIDATION_DEFAULTS.allowedCustomNarrationSummary
          }
        )
      );
    } else if (customHook.length > maxHookLen) {
      errors.push(
        createValidationError(
          'PLAN_CUSTOM_HOOK_TOO_LONG',
          'customHook',
          `Custom hook exceeds maximum length of ${maxHookLen} characters for plan '${normalizedPlan}'.`,
          {
            length: customHook.length,
            maxLength: maxHookLen
          }
        )
      );
    }
  }

  const maxOutroLen =
    policy.maxCustomOutroLength ??
    VALIDATION_DEFAULTS.outroMaxLengthByPlan[normalizedPlan] ??
    0;

  if (customOutro.length > 0) {
    if (!policy.allowCustomOutroCta || maxOutroLen <= 0) {
      errors.push(
        createValidationError(
          'PLAN_CUSTOM_OUTRO_NOT_ALLOWED',
          'customOutroCta',
          `Custom outro CTA is not allowed for plan '${normalizedPlan}'.`,
          {
            allowedModes: VALIDATION_DEFAULTS.allowedCustomNarrationSummary
          }
        )
      );
    } else if (customOutro.length > maxOutroLen) {
      errors.push(
        createValidationError(
          'PLAN_CUSTOM_OUTRO_TOO_LONG',
          'customOutroCta',
          `Custom outro CTA exceeds maximum length of ${maxOutroLen} characters for plan '${normalizedPlan}'.`,
          {
            length: customOutro.length,
            maxLength: maxOutroLen
          }
        )
      );
    }
  }

  // 10. Watermark requirement check
  if (policy.watermarkRequired && rawObj.removeWatermark === true) {
    errors.push(
      createValidationError(
        'PLAN_WATERMARK_REQUIRED',
        'removeWatermark',
        `Watermark is required for plan '${normalizedPlan}' and cannot be removed.`
      )
    );
  }

  return {
    valid: errors.length === 0,
    planKey: normalizedPlan,
    policy,
    presetPolicy,
    errors
  };
}

function assertValidJobAgainstPlanPolicy(jobInput = {}, options = {}) {
  const result = validateJobAgainstPlanPolicy(jobInput, options);
  if (!result.valid) {
    const err = new Error(
      result.errors[0]?.message ||
        `Job configuration violates plan policy for '${result.planKey}'.`
    );
    err.code = result.errors[0]?.code || 'PLAN_POLICY_VIOLATION';
    err.validationErrors = result.errors;
    err.planKey = result.planKey;
    throw err;
  }
  return result;
}

module.exports = {
  VALIDATION_DEFAULTS,
  normalizePlanKey,
  resolvePlanPolicy,
  validateJobAgainstPlanPolicy,
  assertValidJobAgainstPlanPolicy
};
