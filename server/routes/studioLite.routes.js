// server/routes/studioLite.routes.js
const { getSession } = require('../middleware/session');
const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const {
  PLAN_POLICIES,
  PLAN_PRESET_POLICIES,
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  VISUAL_STYLES,
  ALL_MEDIA_MODES,
  RESOLUTION_DIMENSIONS,
  getStudioLiteVoices,
  resolvePresetKey,
} = require('../config/globals');
const { getAllowedPresetsForProduct } = require('../config/params/presetParams');
const {
  STUDIO_LITE_VISUAL_FORMATS,
  getStudioLiteAllowedVisualStyles
} = require('../config/params/visualFormatParams');
const { presentation: visualFormatPresentation } = require('../config/studioLiteVisualFormats.json');
const { getStudioLiteMusicOptions } = require('../utils/musicCatalog');
const { resolveParametersSafe } = require('../services/pipelineService');
const { resolveJobId, generateWithCredits, sendGenerationError } = require('../services/generationCredits');
const { getJobUsage, buildApiUsageBreakdown } = require('../services/usageCostService');
const { resolveUserInputMode } = require('../utils/sharedHelpers');

function normalizeCatalogPlan(rawPlan = 'free_trial') {
  const key = String(rawPlan || 'free_trial').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PLAN_POLICIES, key)
    ? key
    : 'free_trial';
}

function normalizeCatalogLanguage(rawLang = 'es') {
  return String(rawLang || 'es').trim().toLowerCase().startsWith('en')
    ? 'en'
    : 'es';
}

function normalizeMusicSelection(rawMusic = null, fallbackPreset = 'default') {
  if (rawMusic === false || rawMusic === 'no_music' || rawMusic === 'none') {
    return {
      enabled: false,
      mode: 'none',
      trackKey: null
    };
  }

  if (typeof rawMusic === 'string') {
    if (rawMusic === 'auto_mix') {
      return {
        enabled: true,
        mode: 'auto_mix',
        trackKey: null
      };
    }
    return {
      enabled: true,
      mode: 'track',
      trackKey: rawMusic
    };
  }

  if (rawMusic && typeof rawMusic === 'object') {
    const mode =
      rawMusic.mode ||
      (rawMusic.enabled === false
        ? 'none'
        : rawMusic.trackKey
          ? 'track'
          : 'auto_mix');

    if (mode === 'none' || rawMusic.enabled === false) {
      return {
        enabled: false,
        mode: 'none',
        trackKey: null
      };
    }

    if (mode === 'track' && rawMusic.trackKey) {
      return {
        enabled: true,
        mode: 'track',
        trackKey: rawMusic.trackKey
      };
    }

    return {
      enabled: true,
      mode: 'auto_mix',
      trackKey: null,
      ...(rawMusic.mood ? { mood: rawMusic.mood } : {}),
      ...(rawMusic.tone ? { tone: rawMusic.tone } : {})
    };
  }

  const defaultPreset = resolvePresetKey(fallbackPreset);
  return {
    enabled: true,
    mode: 'auto_mix',
    trackKey: null,
    preset: defaultPreset
  };
}

function buildStudioLiteCatalog({
  plan = 'free_trial',
  language = 'es',
  includeDisabled = false,
  preset = null
}) {
  const normalizedPlan = normalizeCatalogPlan(plan);
  const normalizedLang = normalizeCatalogLanguage(language);
  const planPolicy = PLAN_POLICIES[normalizedPlan] || PLAN_POLICIES.free_trial;
  const presetPolicy =
    PLAN_PRESET_POLICIES?.[normalizedPlan] ||
    PLAN_PRESET_POLICIES?.free_trial ||
    {};

  const allowedPresets = getAllowedPresetsForProduct(planPolicy.allowedPresets, 'studio_lite');
  const allowedPresetsSet =
    allowedPresets === 'all'
      ? null
      : new Set(
        Array.isArray(allowedPresets)
          ? allowedPresets
          : ['default']
      );

  const allowedVariantsSet =
    presetPolicy.allowAllVariants || planPolicy.allowedPresetVariants === 'all'
      ? null
      : new Set(
        Array.isArray(presetPolicy.allowedVariants)
          ? presetPolicy.allowedVariants
          : []
      );

  const allowedVisualStylesSet = new Set(getStudioLiteAllowedVisualStyles(planPolicy));

  const allowedMediaModesSet =
    planPolicy.allowedMediaModes === 'all'
      ? null
      : new Set(
        Array.isArray(planPolicy.allowedMediaModes)
          ? planPolicy.allowedMediaModes
          : ['static_only']
      );

  const allowedAspectRatios = Array.isArray(planPolicy.allowedAspectRatios)
    ? planPolicy.allowedAspectRatios
    : ['9:16'];
  const allowedResolutions = Array.isArray(planPolicy.allowedResolutions)
    ? planPolicy.allowedResolutions
    : ['720p'];

  const presets = Object.values(PRESETS || {})
    .filter((item) => includeDisabled || item.enabled !== false)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .map((item) => ({
      key: item.key,
      order: item.order ?? 999,
      label: item.label,
      enabled: item.enabled !== false,
      trending: Boolean(item.trending),
      isNew: Boolean(item.isNew),
      availableForPlan: allowedPresetsSet ? allowedPresetsSet.has(item.key) : true,
      scriptDirective: item.scriptDirective || {},
      visualDirective: item.visualDirective || {},
      renderDirective: item.renderDirective || {},
      musicDirective: item.musicDirective || {}
    }));

  const categories = Object.values(PRESET_CATEGORIES || {})
    .filter((cat) => includeDisabled || cat.enabled !== false)
    .map((cat) => ({
      key: cat.key,
      label: cat.label,
      basePreset: cat.basePreset,
      description: cat.description,
      trending: Boolean(cat.trending),
      isNew: Boolean(cat.isNew),
      defaultVariant:
        presetPolicy.defaultVariantByCategory?.[cat.key] || null,
      subPresets: Array.isArray(cat.subPresets) ? cat.subPresets : []
    }));

  const presetVariants = [];

  const visualStyles = STUDIO_LITE_VISUAL_FORMATS
    .map(({ key, family }) => ({ style: VISUAL_STYLES[key], family }))
    .filter(({ style }) => style && (includeDisabled || style.enabled !== false))
    .map(({ style, family }) => ({
      key: style.key,
      family,
      label: visualFormatPresentation[normalizedLang][style.key]?.label ?? style.label,
      allowTextInImage: Boolean(style.allowTextInImage),
      trending: Boolean(style.trending),
      isNew: Boolean(style.isNew),
      availableForPlan: allowedVisualStylesSet.has(style.key)
    }));

  const mediaModes = (ALL_MEDIA_MODES || [])
    .filter((modeKey) => includeDisabled || modeKey !== 'video_clip')
    .map((modeKey) => ({
      key: modeKey,
      trending: modeKey === 'motion_image',
      isNew: false,
      availableForPlan: modeKey !== 'short_video_clips' && modeKey !== 'video_clip' &&
        (!allowedMediaModesSet || allowedMediaModesSet.has(modeKey))
    }));

  const aspectRatios = Object.entries(RESOLUTION_DIMENSIONS || {}).map(
    ([ratio, resMap]) => ({
      aspectRatio: ratio,
      availableForPlan: allowedAspectRatios.includes(ratio),
      resolutions: Object.entries(resMap || {}).map(([resKey, dims]) => ({
        resolution: resKey,
        width: dims.width,
        height: dims.height,
        availableForPlan:
          allowedAspectRatios.includes(ratio) &&
          allowedResolutions.includes(resKey)
      }))
    })
  );

  const voices = getStudioLiteVoices(normalizedLang, normalizedPlan)
    .filter((v) => includeDisabled || v.enabled !== false)
    .map((v) => ({
      key: v.key,
      id: v.id,
      name: v.name,
      voiceName: v.voiceName,
      language: v.language,
      profile: v.profile,
      tier: v.tier,
      accent: v.accent,
      trending: Boolean(v.trending),
      isNew: Boolean(v.isNew),
      availableForPlan: Boolean(v.availableForPlan)
    }));

  const defaultPreset =
    preset ||
    (Array.isArray(planPolicy.allowedPresets) && planPolicy.allowedPresets[0]) ||
    'default';
  const music = getStudioLiteMusicOptions(defaultPreset);

  return {
    product: 'studio_lite',
    plan: normalizedPlan,
    language: normalizedLang,
    defaults: {
      preset: planPolicy.allowedPresets?.[0] || 'default',
      presetVariant: null,
      visualStyle: planPolicy.defaultVisualStyle || 'minimalist_flat',
      mediaMode: planPolicy.defaultMediaMode || 'static_only',
      aspectRatio: planPolicy.defaultAspectRatio || '9:16',
      resolution: planPolicy.defaultResolution || '720p',
      durationSeconds: planPolicy.defaultDurationSeconds || 30,
      allowedDurationsSec: planPolicy.allowedDurationsSec,
      allowedAspectRatios: planPolicy.allowedAspectRatios,
      allowedResolutions: planPolicy.allowedResolutions,
      musicSelection: music.defaultSelectionId
    },
    presets,
    categories,
    presetVariants,
    visualFormats: {
      aspectRatios,
      visualStyles,
      mediaModes
    },
    voices,
    music
  };
}

router.get('/catalog', (req, res) => {
  try {
    const plan = req.query?.plan || 'free_trial';
    const language = req.query?.language || 'es';
    const preset = req.query?.preset || null;
    const includeDisabled = String(req.query?.includeDisabled || 'false') === 'true';

    const catalog = buildStudioLiteCatalog({
      plan,
      language,
      includeDisabled,
      preset
    });

    const sourcePresets = Array.isArray(catalog?.presets) ? catalog.presets : [];
    const uniquePresetsMap = new Map();

    for (const presetItem of sourcePresets) {
      const key = presetItem?.key || presetItem?.id;
      if (!key) continue;
      if (!uniquePresetsMap.has(key)) {
        uniquePresetsMap.set(key, presetItem);
      }
    }

    const dedupedPresets = Array.from(uniquePresetsMap.values()).sort(
      (a, b) => (a.order ?? 999) - (b.order ?? 999)
    );

    return res.status(200).json({
      success: true,
      catalog: {
        ...catalog,
        presets: dedupedPresets,
      },
    });
  } catch (error) {
    console.error('❌ Error en GET /api/studio-lite/catalog:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Error al obtener el catálogo de studioLite.',
    });
  }
});


router.post('/generate-video', (req, res, next) => getSession().requireSession(req, res, next), async (req, res) => {
  const body = req.body || {};
  let jobId;

  try {
    jobId = body.dryRun === true ? `job_${crypto.randomUUID()}` : resolveJobId(body);
    const resolvedPreset = resolvePresetKey(
      body.userInputs?.preset ??
      body.settings?.preset ??
      body.videoConfig?.preset ??
      body.preset ??
      body.meta?.preset
    );

    const resolvedPresetVariant = [];

    const resolvedVisualStyle =
      body.userInputs?.visualStyle ??
      body.settings?.visualStyle ??
      body.videoConfig?.visualStyle ??
      body.visualStyle ??
      body.meta?.visualStyle ??
      null;

    const resolvedMediaMode =
      body.userInputs?.mediaMode ??
      body.settings?.mediaMode ??
      body.videoConfig?.mediaMode ??
      body.mediaMode ??
      body.meta?.mediaMode ??
      null;

    const resolvedContentPurpose =
      body.userInputs?.contentPurpose ??
      body.contentPurpose ??
      body.settings?.narration?.contentPurpose ??
      null;

    const resolvedNarrationMode =
      body.userInputs?.narrationMode ??
      body.narrationMode ??
      body.videoConfig?.narrationMode ??
      body.meta?.narrationMode ??
      null;

    const resolvedOpeningMode =
      body.userInputs?.openingMode ??
      body.userInputs?.hookMode ??
      body.openingMode ??
      body.hookMode ??
      body.settings?.narration?.opening?.mode ??
      null;

    const resolvedClosingMode =
      body.userInputs?.closingMode ??
      body.userInputs?.ctaMode ??
      body.closingMode ??
      body.ctaMode ??
      body.settings?.narration?.closing?.mode ??
      null;

    const resolvedHookText =
      body.userInputs?.hook ??
      body.userInputs?.customNarrationHook ??
      body.userInputs?.introHookText ??
      body.hook ??
      body.customNarrationHook ??
      body.introHookText ??
      body.settings?.narration?.opening?.text ??
      '';

    const resolvedCtaText =
      body.userInputs?.cta ??
      body.userInputs?.customOutroCta ??
      body.userInputs?.outroText ??
      body.cta ??
      body.customOutroCta ??
      body.outroText ??
      body.settings?.narration?.closing?.text ??
      '';

    const rawMusicSelection =
      body.settings?.music ??
      body.musicConfig ??
      body.music ??
      body.userInputs?.music ??
      null;
    const normalizedMusic = normalizeMusicSelection(rawMusicSelection, resolvedPreset);

    const userInputs = {
      ...(body.userInputs || {}),
      mode: resolveUserInputMode(body.userInputs?.mode ?? body.mode),
      rawContent:
        body.userInputs?.rawContent ??
        body.settings?.rawContent ??
        body.rawContent ??
        '',
      tone:
        body.userInputs?.tone ||
        body.settings?.tone ||
        body.voiceConfig?.tone ||
        body.voice?.tone ||
        body.tone ||
        'storytelling',
      ...(resolvedContentPurpose ? { contentPurpose: resolvedContentPurpose } : {}),
      ...(resolvedNarrationMode ? { narrationMode: resolvedNarrationMode } : {}),
      ...(resolvedOpeningMode
        ? { openingMode: resolvedOpeningMode, hookMode: resolvedOpeningMode }
        : {}),
      ...(resolvedClosingMode
        ? { closingMode: resolvedClosingMode, ctaMode: resolvedClosingMode }
        : {}),
      hook: resolvedHookText,
      cta: resolvedCtaText,
      aspectRatio:
        body.userInputs?.aspectRatio ||
        body.settings?.aspectRatio ||
        body.visualConfig?.aspectRatio ||
        body.visual?.aspectRatio ||
        body.video?.aspectRatio ||
        body.aspectRatio ||
        '9:16',
      preset: resolvedPreset,
      ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
      ...(resolvedVisualStyle !== null ? { visualStyle: resolvedVisualStyle } : {}),
      ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
      voiceId:
        body.userInputs?.voiceId ||
        body.voiceConfig?.voiceId ||
        body.voice?.voiceId ||
        process.env.ELEVENLABS_DEFAULT_VOICE_ID
    };

    const masterPayload = {
      ...body,
      jobId,
      plan: req.identity.plan,
      userPlan: req.identity.plan,
      email: req.identity.email,
      adminOverrides: {},
      resolvedParams: undefined,
      product: 'studio_lite',
      userId: req.identity.id,
      meta: {
        ...(body.meta || {}),
        userId: req.identity.id,
        email: req.identity.email,
        jobId,
        product: 'studio_lite',
        userPlan: req.identity.plan,
        language:
          body.meta?.language ||
          body.userInputs?.language ||
          body.settings?.language ||
          body.llmDirective?.language ||
          'es',
        preset: resolvedPreset,
        ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
        ...(resolvedVisualStyle !== null ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
        targetDurationSeconds:
          body.meta?.targetDurationSeconds ??
          body.targetDurationSeconds ??
          body.durationSeconds
      },
      userInputs,
      settings: {
        ...(body.settings || {}),
        music: {
          ...(typeof body.settings?.music === 'object' ? body.settings.music : {}),
          ...normalizedMusic
        }
      },
      music: {
        ...(typeof body.music === 'object' ? body.music : {}),
        ...normalizedMusic
      },
      musicConfig: {
        ...(typeof body.musicConfig === 'object' ? body.musicConfig : {}),
        enabled: normalizedMusic.enabled,
        ...(normalizedMusic.trackKey ? { track: normalizedMusic.trackKey } : {})
      },
      videoConfig: {
        ...(body.videoConfig || {}),
        preset: resolvedPreset,
        ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
        ...(resolvedVisualStyle !== null ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
        resolution:
          body.videoConfig?.resolution ||
          body.settings?.resolution ||
          body.video?.resolution,
        subtitles: {
          ...(typeof body.videoConfig?.subtitles === 'object'
            ? body.videoConfig.subtitles
            : {}),
          enabled:
            typeof body.videoConfig?.subtitles?.enabled === 'boolean'
              ? body.videoConfig.subtitles.enabled
              : typeof body.videoConfig?.subtitles === 'boolean'
                ? body.videoConfig.subtitles
                : typeof body.video?.subtitles?.enabled === 'boolean'
                  ? body.video.subtitles.enabled
                  : true
        }
      },
      visualConfig: {
        ...(body.visualConfig || {}),
        aspectRatio: userInputs.aspectRatio,
        ...(resolvedVisualStyle !== null ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {})
      },
      voiceConfig: {
        ...(body.voiceConfig || {}),
        voiceId: userInputs.voiceId
      }
    };

    // Modo rápido de inspección de parámetros sin disparar generación de medios ni render
    if (body.dryRun === true) {
      const resolvedParams = resolveParametersSafe(masterPayload);
      return res.status(200).json({
        success: true,
        dryRun: true,
        jobId,
        product: 'studio_lite',
        resolvedParams
      });
    }

    const { result, creditsRemaining } = await generateWithCredits(req, masterPayload, 'studioLite');
    const usageSummary =
      result?.metrics?.usage ||
      getJobUsage(jobId) ||
      result?.usage ||
      null;
    const usageCostByApi =
      result?.costs?.breakdownByApi ||
      result?.usageCostByApi ||
      (usageSummary ? buildApiUsageBreakdown(usageSummary) : null);

    const musicAsset = result?.assets?.music || result?.music || {};
    const finalVideoFileName =
      result?.output?.fileName ||
      result?.video?.fileName ||
      `${jobId}_final_with_music.mp4`;
    const finalVideoUrl =
      result?.output?.videoUrl ||
      result?.videoUrl ||
      result?.video?.videoUrl ||
      `/videos/${finalVideoFileName}`;

    return res.status(200).json({
      success: true,
      jobId,
      product: 'studio_lite',
      videoFileName: finalVideoFileName,
      videoUrl: finalVideoUrl,
      musicApplied: Boolean(musicAsset.applied ?? result?.metrics?.musicApplied),
      trackKey: musicAsset.trackKey || null,
      duckingEnabled: Boolean(
        musicAsset.duckingEnabled ?? result?.settings?.music?.duckingEnabled
      ),
      resolvedParams: result?.resolvedParams || null,
      creditsRemaining,
      usageSummary,
      usageCostByApi,
      payload: result
    });
  } catch (error) {
    return sendGenerationError(res, error, jobId);
  }
});

module.exports = router;