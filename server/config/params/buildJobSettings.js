const {
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PRESET_ALIASES,
  PLAN_PRESET_POLICIES
} = require('../globals');

const STYLE_PROFILES = {
  minimalist_flat: {
    styleAnchor:
      '2D minimalist flat vector editorial illustration, clean geometric shapes, flat solid color fills, crisp edges, uncluttered composition',
    negativeStyleGuard:
      'photorealistic, photograph, photography, 3d render, realistic lighting, skin pores, lens bokeh, camera grain, cinematic film still'
  },
  cartoon_2d: {
    styleAnchor:
      'Expressive 2D cartoon illustration, clean ink outlines, vibrant cel shading, clear character silhouette',
    negativeStyleGuard:
      'photorealistic, raw photograph, hyperrealistic textures, heavy 3d raytracing'
  },
  realistic: {
    styleAnchor:
      'Natural photographic composition, realistic lighting, authentic textures, clear focal subject',
    negativeStyleGuard:
      'flat vector, stick figure, low-poly wireframe, ms paint'
  }
};

const RESOLUTION_DIMENSIONS = {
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

const CUSTOM_HOOK_MAX_LENGTH_BY_PLAN = {
  free_trial: 0,
  pay_per_video: 150,
  pro: 220,
  unlimited: 220
};

function pickFirst(...values) {
  for (const val of values) {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

function normalizePurpose(rawPurpose) {
  if (rawPurpose === 'social_media' || rawPurpose === 'general_narration') {
    return rawPurpose;
  }
  return 'general_narration';
}

function resolveNarrationBlock({
  kind, // 'opening' | 'closing'
  rawMode,
  customText,
  contentPurpose,
  planApplied,
  allowCustomNarrationHooks,
  overridesApplied
}) {
  const defaultMode =
    kind === 'opening'
      ? contentPurpose === 'social_media'
        ? 'hook_social'
        : 'narration'
      : contentPurpose === 'social_media'
        ? 'social_cta'
        : 'narration';

  const normalizedMode = String(rawMode || '').trim().toLowerCase();
  const trimmedCustom = customText ? String(customText).trim() : '';

  // 1. Si el usuario eligió explícitamente 'none'
  if (normalizedMode === 'none') {
    return Object.freeze({
      mode: 'none',
      source: 'none',
      text: null,
      ...(kind === 'opening'
        ? { maxSeconds: 4 }
        : { allowSocialCta: false })
    });
  }

  // 2. Si pidió 'custom' o mandó texto propio
  const wantsCustom = normalizedMode === 'custom' || Boolean(trimmedCustom);
  if (wantsCustom) {
    if (!allowCustomNarrationHooks) {
      overridesApplied.push(
        `${kind}.mode (${planApplied}): custom -> ${defaultMode} (custom hooks not allowed on plan)`
      );
    } else if (trimmedCustom) {
      const maxLen = CUSTOM_HOOK_MAX_LENGTH_BY_PLAN[planApplied] ?? 150;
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
          ? { maxSeconds: 4 }
          : { allowSocialCta: true })
      });
    } else {
      overridesApplied.push(
        `${kind}.mode (${planApplied}): custom without text -> ${defaultMode}`
      );
    }
  }

  // 3. Modo predeterminado válido ('narration', 'hook_social', 'social_cta') o fallback a defaultMode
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
      ? { maxSeconds: 4 }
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

  const planPresetPolicy =
    (PLAN_PRESET_POLICIES && PLAN_PRESET_POLICIES[planApplied]) ||
    (PLAN_PRESET_POLICIES && PLAN_PRESET_POLICIES.free_trial) || {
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
      }
    };

  const allowedCategories =
    planPolicy.allowedPresetCategories ||
    (planPresetPolicy.allowAllCategories
      ? Object.keys(categories)
      : planPresetPolicy.allowedCategories);

  const allowedVariants =
    planPolicy.allowedPresetVariants ||
    (planPresetPolicy.allowAllVariants
      ? Object.keys(variants)
      : planPresetPolicy.allowedVariants);

  const defaultCategory =
    planPresetPolicy.defaultCategory || 'educational_and_explanatory';

  const normalizeToken = (val) =>
    String(val || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');

  const requestedPresetToken = normalizeToken(rawPreset);
  const requestedVariantToken = normalizeToken(rawVariant);

  let resolvedCategoryKey = null;
  let resolvedVariantKey = null;

  // 1. Si vino una variante explícita válida
  if (requestedVariantToken) {
    const mappedVariant = aliases[requestedVariantToken] || requestedVariantToken;
    if (variants[mappedVariant]) {
      resolvedVariantKey = mappedVariant;
      resolvedCategoryKey = variants[mappedVariant].category;
    }
  }

  // 2. Resolver categoría o preset enviado
  if (!resolvedCategoryKey && requestedPresetToken && requestedPresetToken !== 'default') {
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

  // 3. Validar categoría contra la política del plan actual
  if (!resolvedCategoryKey || !allowedCategories.includes(resolvedCategoryKey)) {
    if (requestedPresetToken && requestedPresetToken !== 'default') {
      overridesApplied.push(
        `presetCategory (${planApplied}): ${requestedPresetToken} -> ${defaultCategory}`
      );
    }
    resolvedCategoryKey = defaultCategory;
  }

  // 4. Validar variante contra la política del plan actual (o asignar la base de la categoría)
  if (!resolvedVariantKey || !allowedVariants.includes(resolvedVariantKey)) {
    const fallbackVariant =
      planPresetPolicy.defaultVariantByCategory?.[resolvedCategoryKey] ||
      Object.values(variants).find(
        (v) => v.category === resolvedCategoryKey && allowedVariants.includes(v.key)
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
    (requestedPresetToken || 'default');

  return {
    presetCategory: resolvedCategoryKey,
    presetKey,
    presetVariant: resolvedVariantKey,
    variantVisualStyle: variantObj?.visualStyle || null
  };
}

function buildJobSettings(rawInput = {}, planPolicy = {}) {
  const safeRawInput = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const safePlanPolicy = planPolicy && typeof planPolicy === 'object' ? planPolicy : {};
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
    'free_trial'
  );

  const allowedDurations = safePlanPolicy.allowedDurations || [30];
  const allowedAspectRatios = safePlanPolicy.allowedAspectRatios || ['9:16'];
  const allowedResolutions = safePlanPolicy.allowedResolutions || ['720p'];
  const allowedMediaModes = safePlanPolicy.allowedMediaModes || ['static_only'];
  const allowedVisualStyles = safePlanPolicy.allowedVisualStyles || [
    'realistic',
    'cartoon_2d',
    'minimalist_flat'
  ];

  // Duración
  const rawDuration = pickFirst(
    safeRawInput.targetDurationSeconds,
    userInputs.targetDurationSeconds,
    incomingSettings.durationSeconds,
    userInputs.durationSeconds
  );
  const requestedDuration = rawDuration !== undefined ? Number(rawDuration) : NaN;
  const durationSeconds =
    Number.isFinite(requestedDuration) && allowedDurations.includes(requestedDuration)
      ? requestedDuration
      : (safePlanPolicy.defaultDurationSeconds ?? allowedDurations[0]);
  if (Number.isFinite(requestedDuration) && requestedDuration !== durationSeconds) {
    overridesApplied.push(`durationSeconds: ${requestedDuration} -> ${durationSeconds}`);
  }

  // Aspect Ratio y Resolución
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

  const dims =
    (RESOLUTION_DIMENSIONS[aspectRatio] && RESOLUTION_DIMENSIONS[aspectRatio][resolution]) ||
    { width: 720, height: 1280 };

  // Preset, Categoría y Variante según política de plan
  const rawPresetInput = pickFirst(
    safeRawInput.presetCategory,
    userInputs.presetCategory,
    safeRawInput.preset,
    userInputs.preset,
    videoConfig.preset,
    meta.preset,
    incomingSettings.presetKey,
    'default'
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

  // Estilo visual (respeta estilo explícito del usuario o hereda el de la variante)
  const rawVisualStyle = pickFirst(
    safeRawInput.visualStyle,
    userInputs.visualStyle,
    videoConfig.visualStyle,
    incomingSettings.visualStyle,
    variantVisualStyle
  );
  const visualStyle = allowedVisualStyles.includes(rawVisualStyle)
    ? rawVisualStyle
    : 'minimalist_flat';
  if (rawVisualStyle && rawVisualStyle !== visualStyle) {
    overridesApplied.push(`visualStyle: ${rawVisualStyle} -> ${visualStyle}`);
  }

  const styleProfile = STYLE_PROFILES[visualStyle] || STYLE_PROFILES.minimalist_flat;

  // Modo visual
  const rawMediaMode = pickFirst(
    safeRawInput.mediaMode,
    userInputs.mediaMode,
    videoConfig.mediaMode,
    incomingSettings.mediaMode
  );
  const mediaMode = allowedMediaModes.includes(rawMediaMode)
    ? rawMediaMode
    : (safePlanPolicy.defaultMediaMode ?? allowedMediaModes[0] ?? 'static_only');
  if (rawMediaMode && rawMediaMode !== mediaMode) {
    overridesApplied.push(`mediaMode: ${rawMediaMode} -> ${mediaMode}`);
  }

  // Idioma, contenido, voz y música resueltos desde todas las capas
  const resolvedMode = pickFirst(
    safeRawInput.mode,
    userInputs.mode,
    incomingSettings.mode,
    'idea'
  );
  const resolvedRawContent = String(
    pickFirst(
      safeRawInput.rawContent,
      userInputs.rawContent,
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
    'es'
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

  // Propósito, apertura y cierre de narración
  const contentPurpose = normalizePurpose(
    pickFirst(
      safeRawInput.contentPurpose,
      userInputs.contentPurpose,
      incomingSettings.narration?.contentPurpose
    )
  );

  const allowCustomNarrationHooks =
    safePlanPolicy.allowCustomNarrationHooks ?? planApplied !== 'free_trial';

  const opening = resolveNarrationBlock({
    kind: 'opening',
    rawMode: pickFirst(safeRawInput.openingMode, userInputs.openingMode),
    customText: pickFirst(safeRawInput.introHookText, userInputs.introHookText),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    overridesApplied
  });

  const closing = resolveNarrationBlock({
    kind: 'closing',
    rawMode: pickFirst(safeRawInput.closingMode, userInputs.closingMode),
    customText: pickFirst(safeRawInput.outroText, userInputs.outroText),
    contentPurpose,
    planApplied,
    allowCustomNarrationHooks,
    overridesApplied
  });

  if (contentPurpose === 'general_narration' && closing.mode === 'social_cta') {
    warnings.push('closingMode is social_cta while contentPurpose is general_narration');
  }

  const capabilities = Object.freeze({
    allowCustomNarrationHooks,
    allowedMediaModes,
    maxMotionImagesPerVideo: safePlanPolicy.maxMotionImagesPerVideo ?? 0,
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
        pickFirst(safeRawInput.fps, userInputs.fps, videoConfig.fps, incomingSettings.fps, 30)
      ) || 30,
    durationSeconds,
    voiceId: resolvedVoiceId,
    tone: pickFirst(safeRawInput.tone, userInputs.tone, incomingSettings.tone, 'engaging'),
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
        ) || 'default',
      burnIn: true
    }),
    watermark: Object.freeze({
      enabled: safePlanPolicy.watermarkRequired ?? true,
      text: 'Power by Cempa.ai',
      position: 'top_right'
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
          safeRawInput.videoGeneration?.nativeAudio,
          incomingSettings.videoGeneration?.nativeAudio
        )
      ),
      qualityTier:
        pickFirst(
          safeRawInput.videoGeneration?.qualityTier,
          incomingSettings.videoGeneration?.qualityTier,
          'standard'
        ) || 'standard'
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
