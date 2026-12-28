// services/pipelineService.js
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const {
  PLAN_POLICIES,
  PLAN_PRESET_POLICIES,
  NARRATION_DEFAULTS,
  PRODUCTS,
  PRESETS,
  PRESET_VARIANTS,
  AI_MODELS,
  VOICE_CATALOG,
  resolveAiModelId,
  resolveVoiceModelId,
  resolvePresetKey,
  resolvePresetVariant
} = require('../config/globals');
const {
  normalizeVisualStyleKey,
  normalizeVisualMediaModeKey,
  VISUAL_STYLE_CATALOG,
  resolveStudioLiteMotionLimit
} = require('../config/params/visualFormatParams');
const { normalizeKey, resolvePlanPolicy, resolveUserInputMode } = require('../utils/sharedHelpers');
const pipelineRegistry = require('../config/params/pipelineRegistry');
const { generateStructuredScript } = require('./llmService');
const { generateAllScenesAudio } = require('./audioService');
const { generateAllScenesVisuals } = require('./visualService');
const musicService = require('./musicService');
const { renderFinalVideo, prepareSubtitleTimeline } = require('./renderService');
const { requireProductionEmphasis } = require('../utils/subtitleTiming');
const {
  initJobUsage,
  recordStepUsage,
  getJobUsage,
  buildApiUsageBreakdown
} = require('./usageCostService');
const { resolveSubtitleParams } = require('../config/params/subtitleParams');
const { buildJobSettings } = require('../config/params/buildJobSettings');
const {
  validateJobAgainstPlanPolicy
} = require('../config/params/validateJobAgainstPlanPolicy');

const DEFAULT_PLAN_POLICY = PLAN_POLICIES?.free_trial || {};
const DEFAULT_PRESET_POLICY = PLAN_PRESET_POLICIES?.free_trial || {};
const DEFAULT_NARRATION = NARRATION_DEFAULTS || {
  defaultContentPurpose: 'general_narration',
  openingMaxSeconds: 4,
  defaultTone: 'engaging',
  defaultFps: 30,
  watermark: {
    text: 'Power by Cempa.ai',
    position: 'top_right'
  }
};

function normalizeVariantKeySafe(rawVariant) {
  return null;
}

const ALLOWED_ASPECT_RATIOS = new Set(
  Array.from(
    new Set([
      ...(DEFAULT_PLAN_POLICY.allowedAspectRatios || ['9:16']),
      ...Object.values(PLAN_POLICIES || {}).flatMap(
        (p) => p.allowedAspectRatios || []
      )
    ])
  )
);

const VIDEO_CLIP_MODES = new Set(['video_clip', 'short_video_clips']);

function resolveTargetSceneCountForDuration(durationSeconds = 30) {
  const sec = Number(durationSeconds) || 30;
  if (sec <= 35) return 4;
  if (sec <= 70) return 6;
  return 8;
}

function resolveEffectiveMediaMode({
  rawInput = {},
  jobSettings = {},
  resolvedParams = {}
} = {}) {
  const candidates = [
    rawInput?.mediaMode,
    rawInput?.videoConfig?.mediaMode,
    rawInput?.userInputs?.mediaMode,
    rawInput?.meta?.mediaMode,
    jobSettings?.mediaMode,
    resolvedParams?.visualFormat?.mediaMode?.key
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const normalized =
        typeof normalizeVisualMediaModeKey === 'function'
          ? normalizeVisualMediaModeKey(candidate.trim())
          : candidate.trim();
      if (VIDEO_CLIP_MODES.has(candidate.trim()) || VIDEO_CLIP_MODES.has(normalized)) {
        return normalized;
      }
    }
  }

  const fallbackMode =
    jobSettings?.mediaMode ||
    resolvedParams?.visualFormat?.mediaMode?.key ||
    'static_only';

  return typeof normalizeVisualMediaModeKey === 'function'
    ? normalizeVisualMediaModeKey(fallbackMode)
    : fallbackMode;
}

function applyStudioLitePresetDirection(resolved, settings, payload, product) {
  const preset = PRESETS[settings.presetKey];
  if (product !== 'studio_lite' || !preset?.studioLiteOnly) return resolved;

  const voiceAndScript = resolved?.voiceAndScript;
  const explicitTone = [payload.tone, payload.userInputs?.tone, payload.settings?.tone]
    .find((value) => typeof value === 'string' && value.trim());
  return {
    ...resolved,
    voiceAndScript: {
      ...voiceAndScript,
      script: {
        ...preset.scriptDirective,
        ...voiceAndScript?.script,
        ...(explicitTone ? { tone: explicitTone } : {})
      },
      audioMix: {
        baseMusicVolume: preset.musicDirective.baseVolume,
        fadeOutSeconds: preset.musicDirective.fadeOutSeconds,
        ...voiceAndScript?.audioMix
      }
    }
  };
}

function resolveParametersSafe(payload = {}, adminOverrides = {}) {
  if (typeof pipelineRegistry.resolvePipelineParameters === 'function') {
    return pipelineRegistry.resolvePipelineParameters(payload, adminOverrides);
  }
  const product = normalizeKey(payload.meta?.product || payload.product, {}, PRODUCTS, 'studio_lite');
  const built = buildJobSettings(payload, resolvePlanPolicy(payload.meta?.userPlan), { product });
  if (built && typeof built === 'object' && built.settings) {
    return applyStudioLitePresetDirection(built.settings, built.settings, payload, product);
  }
  const meta = payload?.meta || {};
  const userInputs = payload?.userInputs || {};
  const videoConfig = payload?.videoConfig || {};
  const defaultAspect = DEFAULT_PLAN_POLICY.defaultAspectRatio || '9:16';
  const defaultRes = DEFAULT_PLAN_POLICY.defaultResolution || '720p';
  const defaultStyle =
    (Array.isArray(DEFAULT_PLAN_POLICY.allowedVisualStyles) &&
      DEFAULT_PLAN_POLICY.allowedVisualStyles[0]) ||
    'minimalist_flat';
  const defaultMedia = DEFAULT_PLAN_POLICY.defaultMediaMode || 'static_only';
  const resolvedPresetKey = resolvePresetKey(
    userInputs.preset || meta.preset || videoConfig.preset || 'default'
  );
  const resolvedVariantKey = normalizeVariantKeySafe(
    userInputs.presetVariant || meta.presetVariant || videoConfig.presetVariant
  );
  const rawStyle =
    videoConfig.visualStyle ||
    userInputs.visualStyle ||
    meta.visualStyle ||
    defaultStyle;
  const rawMedia =
    videoConfig.mediaMode ||
    userInputs.mediaMode ||
    meta.mediaMode ||
    defaultMedia;

  return {
    meta: {
      userPlan: meta.userPlan || 'free_trial',
      product: meta.product || payload?.product || 'studio_lite'
    },
    preset: {
      key: Object.prototype.hasOwnProperty.call(PRESETS || {}, resolvedPresetKey)
        ? resolvedPresetKey
        : 'default',
      activeVariant: resolvedVariantKey
    },
    format: {
      aspectRatio:
        videoConfig.aspectRatio ||
        userInputs.aspectRatio ||
        meta.aspectRatio ||
        defaultAspect,
      resolution: videoConfig.resolution || userInputs.resolution || defaultRes
    },
    visualFormat: {
      style: {
        key:
          typeof normalizeVisualStyleKey === 'function'
            ? normalizeVisualStyleKey(rawStyle)
            : rawStyle
      },
      mediaMode: {
        key:
          typeof normalizeVisualMediaModeKey === 'function'
            ? normalizeVisualMediaModeKey(rawMedia)
            : rawMedia
      }
    },
    voiceAndScript: {}
  };
}

function buildNormalizedPayloadSafe(rawInput = {}, adminOverrides = {}) {
  if (
    typeof pipelineRegistry.buildNormalizedPipelinePayload === 'function'
  ) {
    return pipelineRegistry.buildNormalizedPipelinePayload(
      rawInput,
      adminOverrides
    );
  }
  const base = rawInput && typeof rawInput === 'object' ? { ...rawInput } : {};
  const resolvedParams =
    base.resolvedParams && typeof base.resolvedParams === 'object'
      ? base.resolvedParams
      : resolveParametersSafe(base, adminOverrides);

  return {
    ...base,
    meta: {
      ...(base.meta || {})
    },
    userInputs: {
      ...(base.userInputs || {}),
      ...(base.contentPurpose !== undefined
        ? { contentPurpose: base.contentPurpose }
        : {}),
      ...(base.narrationMode !== undefined
        ? { narrationMode: base.narrationMode }
        : {}),
      ...(base.customNarrationHook !== undefined
        ? { customNarrationHook: base.customNarrationHook }
        : {}),
      ...(base.customOutroCta !== undefined
        ? { customOutroCta: base.customOutroCta }
        : {}),
      ...(base.openingMode !== undefined
        ? { openingMode: base.openingMode }
        : {}),
      ...(base.closingMode !== undefined
        ? { closingMode: base.closingMode }
        : {}),
      ...(base.introHookText !== undefined
        ? { introHookText: base.introHookText }
        : {}),
      ...(base.outroText !== undefined ? { outroText: base.outroText } : {})
    },
    videoConfig: {
      ...(base.videoConfig || {})
    },
    resolvedParams
  };
}

function normalizeAspectRatio(
  rawRatio,
  fallback = DEFAULT_PLAN_POLICY.defaultAspectRatio || '9:16'
) {
  const candidate = String(rawRatio || '').trim();
  if (ALLOWED_ASPECT_RATIOS.has(candidate)) {
    return candidate;
  }
  return ALLOWED_ASPECT_RATIOS.has(fallback) ? fallback : '9:16';
}

function resolveOptionalVideoService() {
  const candidateFiles = ['./videoService', './videoGeneratorService'];
  for (const relPath of candidateFiles) {
    try {
      const fullPath = path.resolve(__dirname, `${relPath}.js`);
      if (fs.existsSync(fullPath)) {
        const mod = require(relPath);
        const fn =
          mod?.generateVideo ||
          mod?.generateSceneVideos ||
          mod?.generateVideoClips ||
          mod?.renderBaseVideo ||
          (typeof mod === 'function' ? mod : null);
        if (typeof fn === 'function') {
          return fn;
        }
      }
    } catch (_) {
      // Si no existe o no exporta función compatible, continuamos con el flujo actual
    }
  }
  return null;
}

function ensureResolvedParams(payload, adminOverrides = {}) {
  const nextPayload =
    payload && typeof payload === 'object' ? { ...payload } : {};
  const resolvedParams =
    nextPayload.resolvedParams && typeof nextPayload.resolvedParams === 'object'
      ? nextPayload.resolvedParams
      : resolveParametersSafe(nextPayload, adminOverrides);

  return {
    ...nextPayload,
    resolvedParams
  };
}

function syncVideoUrlIntoPayload(
  payload,
  fallbackResult = null,
  adminOverrides = {}
) {
  const nextPayload = ensureResolvedParams(payload, adminOverrides);
  const existingVideoObj =
    nextPayload.video && typeof nextPayload.video === 'object'
      ? { ...nextPayload.video }
      : {};

  const resolvedUrl =
    existingVideoObj.videoUrl ||
    existingVideoObj.url ||
    nextPayload.videoUrl ||
    fallbackResult?.video?.videoUrl ||
    fallbackResult?.videoUrl ||
    nextPayload?.renderResult?.videoUrl ||
    null;

  if (resolvedUrl) {
    existingVideoObj.videoUrl = resolvedUrl;
  }

  nextPayload.video = existingVideoObj;
  return nextPayload;
}

function sanitizeVideoPersistencePayload(rawUpdate = {}) {
  const sanitized =
    rawUpdate && typeof rawUpdate === 'object' ? { ...rawUpdate } : {};
  const candidateUserId =
    sanitized.userId ?? sanitized?.meta?.userId ?? sanitized?.user?._id ?? null;
  const candidateEmail =
    (typeof sanitized.email === 'string' && sanitized.email) ||
    (typeof sanitized.userEmail === 'string' && sanitized.userEmail) ||
    (typeof sanitized?.user?.email === 'string' && sanitized.user.email) ||
    (typeof candidateUserId === 'string' && candidateUserId.includes('@')
      ? candidateUserId
      : '');

  if (candidateEmail && !sanitized.email) {
    sanitized.email = candidateEmail.trim().toLowerCase();
  }

  if (
    candidateUserId &&
    typeof candidateUserId === 'object' &&
    typeof candidateUserId.toString === 'function' &&
    mongoose.Types.ObjectId.isValid(candidateUserId.toString())
  ) {
    sanitized.userId = candidateUserId.toString();
  } else if (
    typeof candidateUserId === 'string' &&
    mongoose.Types.ObjectId.isValid(candidateUserId)
  ) {
    sanitized.userId = candidateUserId;
  } else {
    delete sanitized.userId;
  }

  return sanitized;
}

function mergePipelineStepResult(
  prevPayload = {},
  stepResult = {},
  adminOverrides = {}
) {
  const basePrev =
    prevPayload && typeof prevPayload === 'object' ? prevPayload : {};
  const rawStep =
    stepResult?.payload && typeof stepResult.payload === 'object'
      ? { ...stepResult, ...stepResult.payload }
      : stepResult && typeof stepResult === 'object'
        ? stepResult
        : {};

  const rawScenes =
    rawStep?.llmDirective?.structuredScript?.scenes ||
    rawStep?.structuredScript?.scenes ||
    (Array.isArray(rawStep?.scenes) ? rawStep.scenes : null) ||
    basePrev?.llmDirective?.structuredScript?.scenes ||
    basePrev?.scenes ||
    [];

  const rawImagesList =
    rawStep?.visual?.images ||
    rawStep?.visual?.scenes ||
    rawStep?.images ||
    [];

  const normalizedScenes = rawScenes.map((sc, idx) => {
    const matchedImg =
      rawImagesList.find((img) => img?.sceneNumber === sc?.sceneNumber) ||
      rawImagesList[idx] ||
      null;

    const resolvedImageUrl =
      sc?.visual?.imageUrl ||
      sc?.visual?.url ||
      sc?.imageUrl ||
      matchedImg?.imageUrl ||
      matchedImg?.url ||
      null;

    return {
      ...sc,
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      visual: {
        ...(sc?.visual || {}),
        ...(resolvedImageUrl
          ? {
              imageUrl: sc?.visual?.imageUrl || resolvedImageUrl,
              url: sc?.visual?.url || resolvedImageUrl
            }
          : {})
      }
    };
  });

  const baseScript =
    rawStep?.llmDirective?.structuredScript ||
    rawStep?.structuredScript ||
    basePrev?.llmDirective?.structuredScript ||
    basePrev?.structuredScript ||
    null;

  const merged = {
    ...basePrev,
    ...rawStep,
    settings: basePrev.settings || rawStep.settings,
    canonicalContext: basePrev.canonicalContext || rawStep.canonicalContext,
    ...(baseScript
      ? {
          llmDirective: {
            ...(basePrev.llmDirective || {}),
            ...(rawStep.llmDirective || {}),
            structuredScript: {
              ...baseScript,
              scenes: normalizedScenes
            }
          }
        }
      : {})
  };

  return ensureResolvedParams(merged, adminOverrides);
}

function preparePipeline(masterPayload = {}) {
  const rawInput =
    masterPayload && typeof masterPayload === 'object' ? masterPayload : {};
  const adminOverrides =
    rawInput.adminOverrides && typeof rawInput.adminOverrides === 'object'
      ? rawInput.adminOverrides
      : {};

  const normalizedBase = buildNormalizedPayloadSafe(rawInput, adminOverrides);
  const jobId = normalizedBase?.meta?.jobId || `job_${Date.now()}`;
  let resolvedParams = normalizedBase.resolvedParams;

  const normalizedPlan =
    resolvedParams?.meta?.userPlan ||
    normalizeKey(rawInput?.meta?.userPlan, {}, PLAN_POLICIES, 'free_trial');
  const normalizedProduct =
    resolvedParams?.meta?.product ||
    normalizeKey(
      rawInput?.meta?.product || rawInput?.product,
      {},
      PRODUCTS,
      'studio_lite'
    );
  const planPolicy = resolvePlanPolicy(normalizedPlan);

  const {
    settings: rawJobSettings,
    capabilities: jobCapabilities,
    diagnostics: jobDiagnostics
  } = buildJobSettings(rawInput, planPolicy, { product: normalizedProduct });

  const effectiveMediaMode = normalizedProduct === 'studio_lite'
    ? rawJobSettings.mediaMode
    : resolveEffectiveMediaMode({ rawInput, jobSettings: rawJobSettings, resolvedParams });

  if (VIDEO_CLIP_MODES.has(effectiveMediaMode) ||
      rawInput.mediaGeneration?.useShortVideoClipsService) {
    throw Object.assign(new Error('MEDIA_MODE_UNAVAILABLE'), {
      code: 'MEDIA_MODE_UNAVAILABLE', statusCode: 409
    });
  }

  const targetDurationSeconds =
    Number(
      rawJobSettings?.durationSeconds ||
        resolvedParams?.voiceAndScript?.script?.durationSeconds ||
        rawInput?.durationSeconds ||
        rawInput?.userInputs?.durationSeconds ||
        30
    ) || 30;

  const targetScenesCount =
    resolveTargetSceneCountForDuration(targetDurationSeconds);
  const maxMotionImagesPerVideo = normalizedProduct === 'studio_lite'
    ? resolveStudioLiteMotionLimit(planPolicy, adminOverrides.maxMotionByPlan?.[normalizedPlan])
    : typeof pipelineRegistry?.resolveMaxMotionImagesPerVideo === 'function'
      ? pipelineRegistry.resolveMaxMotionImagesPerVideo(
          normalizedPlan,
          adminOverrides?.maxMotionByPlan
        )
      : (planPolicy?.maxMotionImagesPerVideo ?? 0);

  const jobSettings = {
    ...rawJobSettings,
    durationSeconds: targetDurationSeconds,
    targetScenesCount,
    mediaMode: effectiveMediaMode,
    maxMotionImagesPerVideo
  };

  const normalizedPreset = resolvePresetKey(
    jobSettings?.presetKey ||
      resolvedParams?.preset?.key ||
      rawInput?.userInputs?.preset ||
      'default'
  );
  const normalizedPresetVariant = normalizeVariantKeySafe(
    jobSettings?.presetVariant ?? resolvedParams?.preset?.activeVariant ?? null
  );
  const rawVisualStyle =
    jobSettings?.visualStyle ||
    resolvedParams?.visualFormat?.style?.key ||
    'minimalist_flat';
  const normalizedVisualStyle = normalizedProduct === 'studio_lite'
    ? jobSettings.visualStyle
    : normalizeVisualStyleKey(rawVisualStyle);
  const normalizedMediaMode = effectiveMediaMode;

  const resolvedAspectRatio = normalizeAspectRatio(
    jobSettings?.aspectRatio ||
      resolvedParams?.format?.aspectRatio ||
      normalizedBase?.videoConfig?.aspectRatio ||
      planPolicy?.defaultAspectRatio ||
      '9:16'
  );

  resolvedParams = {
    ...applyStudioLitePresetDirection(resolvedParams, jobSettings, rawInput, normalizedProduct),
    // This snapshot distinguishes a newly prepared 3D Render job from legacy
    // requests that used the same raw ID but rendered as Cinematic 3D.
    ...(normalizedProduct === 'studio_lite' ? {
      visualFormat: {
        ...resolvedParams?.visualFormat,
        ...(normalizedVisualStyle === '3d_render' || resolvedParams?.visualFormat?.style
          ? { style: VISUAL_STYLE_CATALOG[normalizedVisualStyle] }
          : {}),
        mediaMode: {
          ...resolvedParams?.visualFormat?.mediaMode,
          key: normalizedMediaMode
        }
      }
    } : {}),
    subtitles: resolveSubtitleParams({
      preset: normalizedPreset,
      variant: normalizedPresetVariant,
      aspectRatio: resolvedAspectRatio,
      resolution: jobSettings.resolution,
      plan: normalizedPlan,
      explicitStyle: jobSettings.subtitles.styleKey,
      studioLiteSelection: normalizedProduct === 'studio_lite' ? jobSettings.subtitles : null
    })
  };

  const resolvedLlmModelId = resolveAiModelId('llm', {
    explicitModelId: normalizedBase?.llmConfig?.modelId || null,
    preset: normalizedPreset,
    userPlan: normalizedPlan
  });

  const resolvedImageModelId = resolveAiModelId('image', {
    explicitModelId: normalizedBase?.visualConfig?.imageModelId || null,
    preset: normalizedPreset,
    userPlan: normalizedPlan
  });

  const defaultVoiceModelId =
    resolvedParams?.voiceAndScript?.voice?.modelId ||
    resolveVoiceModelId({
      explicitModelId:
        normalizedBase?.voiceConfig?.modelId || normalizedBase?.voice?.modelId,
      preset: normalizedPreset,
      userPlan: normalizedPlan
    });

  const resolvedMotionModelId = String(
    resolveAiModelId('videoClip', {
      explicitModelId:
        resolvedParams?.models?.videoClip ||
        normalizedBase?.visualConfig?.videoClipModelId ||
        null,
      preset: normalizedPreset,
      userPlan: normalizedPlan
    }) ||
      resolveAiModelId('motion', {
        explicitModelId:
          resolvedParams?.models?.motion ||
          normalizedBase?.visualConfig?.motionModelId ||
          normalizedBase?.visual?.motionModelId ||
          normalizedBase?.userInputs?.motionImageModelId ||
          null,
        preset: normalizedPreset,
        userPlan: normalizedPlan
      }) ||
      ''
  )
    .trim()
    .replace(/^models\//, '');

  const studioLiteVoice = normalizedProduct === 'studio_lite'
    ? { key: jobSettings.voiceKey, ...VOICE_CATALOG[jobSettings.voiceKey] } : null;
  const canonicalContext = {
    jobId,
    product: normalizedProduct,
    plan: normalizedPlan,
    preset: normalizedPreset,
    presetCategory: jobSettings.presetCategory || null,
    presetVariant: normalizedPresetVariant,
    visualStyle: normalizedVisualStyle,
    mediaMode: normalizedMediaMode,
    aspectRatio: resolvedAspectRatio,
    resolution: jobSettings.resolution,
    fps: jobSettings.fps || DEFAULT_NARRATION.defaultFps || 30,
    targetDurationSeconds,
    targetScenesCount,
    maxMotionImagesPerVideo,
    ...(studioLiteVoice ? { voice: studioLiteVoice, language: studioLiteVoice.language } : {}),
    models: {
      llm: resolvedLlmModelId,
      image: resolvedImageModelId,
      voice: defaultVoiceModelId,
      motion: resolvedMotionModelId
    }
  };

  const currentPayload = {
    ...normalizedBase,
    aspectRatio: resolvedAspectRatio,
    mediaMode: normalizedMediaMode,
    meta: {
      ...normalizedBase.meta,
      jobId,
      userPlan: normalizedPlan,
      product: normalizedProduct,
      preset: normalizedPreset,
      presetCategory: jobSettings.presetCategory,
      presetVariant: normalizedPresetVariant,
      visualStyle: normalizedVisualStyle,
      mediaMode: normalizedMediaMode,
      aspectRatio: resolvedAspectRatio,
      targetDurationSeconds,
      targetScenesCount
    },
    videoConfig: {
      ...(normalizedBase.videoConfig || {}),
      aspectRatio: resolvedAspectRatio,
      resolution: jobSettings.resolution,
      fps: jobSettings.fps,
      visualStyle: normalizedVisualStyle,
      mediaMode: normalizedMediaMode,
      includeNativeAudio: false
    },
    ...(VIDEO_CLIP_MODES.has(normalizedMediaMode)
      ? {
          mediaGeneration: {
            ...(normalizedBase.mediaGeneration || {}),
            useShortVideoClipsService: true
          }
        }
      : {}),
    voiceConfig: {
      ...(normalizedBase.voiceConfig || {}),
      ...(studioLiteVoice ? {
        key: studioLiteVoice.key, voiceKey: studioLiteVoice.key, voiceId: studioLiteVoice.id,
        voiceName: studioLiteVoice.voiceName, language: studioLiteVoice.language
      } : {}),
      modelId: defaultVoiceModelId
    },
    resolvedParams,
    canonicalContext,
    settings: jobSettings,
    userInputs: {
      ...(normalizedBase.userInputs || {}),
      ...(jobSettings?.userInputs || {}),
      ...(normalizedProduct === 'studio_lite' ? { visualStyle: normalizedVisualStyle } : {}),
      preset: normalizedPreset,
      ...(normalizedPresetVariant ? { presetVariant: normalizedPresetVariant } : {}),
      mode: jobSettings.mode,
      rawContent:
        jobSettings?.userInputs?.rawContent ??
        normalizedBase?.userInputs?.rawContent ??
        ''
    },
    capabilities: jobCapabilities,
    mode: jobSettings.mode,
    language: jobSettings.language,
    narration: jobSettings.narration,
    targetDurationSeconds,
    targetScenesCount
  };

  if (!String(currentPayload.userInputs.rawContent).trim()) {
    throw Object.assign(new Error('GENERATION_INPUT_REQUIRED'), {
      code: 'GENERATION_INPUT_REQUIRED', statusCode: 400
    });
  }

  const planGuard = validateJobAgainstPlanPolicy({
    ...jobSettings,
    mediaMode: normalizedProduct === 'studio_lite' ? jobSettings.mediaMode :
      rawInput.mediaMode ?? rawInput.videoConfig?.mediaMode ??
        rawInput.userInputs?.mediaMode ?? rawInput.meta?.mediaMode ?? jobSettings.mediaMode,
    durationSeconds: rawInput.durationSec ?? rawInput.videoConfig?.durationSeconds ?? jobSettings.durationSeconds,
    aspectRatio: rawInput.aspectRatio ?? rawInput.videoConfig?.aspectRatio ?? jobSettings.aspectRatio,
    mode: resolveUserInputMode(rawInput.userInputs?.mode ?? rawInput.mode ?? jobSettings.mode),
    userPlan: normalizedPlan,
    planKey: normalizedPlan,
    settings: jobSettings,
    capabilities: jobCapabilities,
    planPolicy,
    rawInput
  }, { product: normalizedProduct });

  if (!planGuard.valid) {
    const guardIssues = Array.isArray(planGuard.violations)
      ? planGuard.violations
      : Array.isArray(planGuard.errors)
        ? planGuard.errors
        : [];
    const effectiveGuardPlan =
      planGuard.plan || planGuard.planKey || normalizedPlan;
    const guardMessage = `[PlanGuard Blocked] Job ${jobId} violated plan "${effectiveGuardPlan}" policy: ${guardIssues
      .map((v) => `${v.field || 'unknown'} (${v.reason || v.message || v.code || 'policy_violation'})`)
      .join('; ')}`;

    jobDiagnostics.errors = [
      ...(Array.isArray(jobDiagnostics.errors) ? jobDiagnostics.errors : []),
      ...guardIssues.map((v) => v.reason || v.message || `${v.field}: ${v.code || 'policy_violation'}`)
    ];

    console.error(`🛑 ${guardMessage}`);

    const err = new Error(guardMessage);
    err.code = 'PLAN_POLICY_VIOLATION';
    err.statusCode = 403;
    err.jobId = jobId;
    err.plan = effectiveGuardPlan;
    err.violations = guardIssues;
    err.diagnostics = jobDiagnostics;
    throw err;
  }

  return {
    jobId, rawInput, currentPayload,
    adminOverrides, jobSettings, jobCapabilities,
    jobDiagnostics, normalizedPlan, normalizedProduct,
    normalizedPreset, normalizedPresetVariant, normalizedVisualStyle,
    normalizedMediaMode, resolvedAspectRatio, resolvedLlmModelId,
    resolvedImageModelId, defaultVoiceModelId, resolvedMotionModelId,
    targetDurationSeconds, targetScenesCount, effectiveMediaMode,
    canonicalContext, resolvedParams, maxMotionImagesPerVideo,
    planPolicy
  };
}

function requireOriginalStudioLiteScript(settings, sourceScript, scenes) {
  const comparable = text => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const original = comparable(sourceScript);
  const opening = settings.narration.opening.mode === 'custom' ? comparable(settings.narration.opening.text) : '';
  const closing = settings.narration.closing.mode === 'custom' ? comparable(settings.narration.closing.text) : '';
  const narration = comparable(scenes.map(scene => scene.voiceoverText).join(' '));
  const spoken = comparable(scenes.map(scene =>
    String(scene.spokenText || scene.voiceoverText || '').replace(/\[[^\]]*\]/g, ' ')
  ).join(' '));
  const additions = [
    opening && original !== opening && !original.startsWith(opening + ' ') ? opening : '',
    original,
    closing && original !== closing && !original.endsWith(' ' + closing) ? closing : ''
  ];
  const expected = additions.filter(Boolean).join(' ');
  if (!original || spoken !== narration || narration !== expected) {
    throw Object.assign(new Error('Final narration changed the submitted Custom Script'), {
      code: 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED'
    });
  }
}

async function runCompletePipeline(prepared) {
  const {
    jobId, rawInput, adminOverrides, jobSettings, jobCapabilities,
    jobDiagnostics, normalizedPlan, normalizedProduct,
    normalizedPreset, normalizedPresetVariant, normalizedVisualStyle,
    normalizedMediaMode, resolvedAspectRatio, resolvedLlmModelId,
    resolvedImageModelId, defaultVoiceModelId, resolvedMotionModelId,
    targetDurationSeconds, targetScenesCount, effectiveMediaMode,
    canonicalContext, resolvedParams, maxMotionImagesPerVideo,
    planPolicy
  } = prepared;
  let { currentPayload } = prepared;

  initJobUsage(jobId, {
    userId: currentPayload?.meta?.userId || currentPayload?.userId || null,
    userPlan: normalizedPlan,
    product: normalizedProduct
  });

  console.log(
    `🚀 [Pipeline Master] Iniciando flujo completo para Job ID: ${jobId} | Producto: [${normalizedProduct}] | Plan: [${normalizedPlan}] | Preset: [${normalizedPreset}] | Variant: [${normalizedPresetVariant || 'none'}] | Style: [${normalizedVisualStyle}] | MediaMode: [${normalizedMediaMode}] | AspectRatio: [${resolvedAspectRatio}] | TargetDur: [${targetDurationSeconds}s / ${targetScenesCount} escenas] | VoiceModel: [${defaultVoiceModelId}] | MotionModel: [${resolvedMotionModelId}] (maxDur=${planPolicy.maxDurationSeconds}s)`
  );

  // 1. Paso de IA: Generar guion estructurado con Gemini
  console.log(`1️⃣ Ejecutando Gemini (Generación de guion)...`);
  const llmStart = Date.now();
  const sourceScript = currentPayload.userInputs?.rawContent;
  currentPayload = ensureResolvedParams(
    await generateStructuredScript(currentPayload),
    adminOverrides
  );

  currentPayload = {
    ...currentPayload,
    canonicalContext,
    settings: jobSettings,
    capabilities: jobCapabilities,
    narration: jobSettings.narration,
    voiceId: jobSettings.voiceId || currentPayload.voiceId,
    language: jobSettings.language || currentPayload.language
  };

  const generatedScenes =
    currentPayload?.llmDirective?.structuredScript?.scenes || [];
  const activeSfxCount = generatedScenes.filter(
    (sc) => sc?.sfxCue?.enabled === true
  ).length;
  const usageMeta =
    currentPayload?.llmDirective?.usageMetadata ||
    currentPayload?.llmDirective?.usage ||
    {};
  const scriptTokens = Number(
    usageMeta.totalTokens ??
      Number(usageMeta.inputTokens || 0) + Number(usageMeta.outputTokens || 0)
  );
  recordStepUsage(jobId, 'script_generation', {
    provider:
      currentPayload?.llmDirective?.provider ||
      AI_MODELS?.llm?.provider ||
      'google-gemini',
    model: currentPayload?.llmDirective?.model || resolvedLlmModelId,
    llmTokens: Number.isFinite(scriptTokens) ? scriptTokens : 0,
    inputTokens: Number(usageMeta.inputTokens || 0),
    outputTokens: Number(usageMeta.outputTokens || 0),
    sfxCuesCount: activeSfxCount,
    latencyMs: Date.now() - llmStart
  });

  const subtitleTreatment = resolvedParams.subtitles?.treatment;
  if (subtitleTreatment === 'keyword') requireProductionEmphasis(generatedScenes);
  if (normalizedProduct === 'studio_lite' && jobSettings.mode === 'custom_script') {
    requireOriginalStudioLiteScript(jobSettings, sourceScript, generatedScenes);
  }

  // 2. Paso de Audio: Generar los MP3 por escena con ElevenLabs
  console.log(`2️⃣ Ejecutando ElevenLabs (Síntesis de voz)...`);
  const audioStart = Date.now();
  currentPayload = mergePipelineStepResult(
    currentPayload,
    await generateAllScenesAudio(currentPayload),
    adminOverrides
  );
  const audioScenes =
    currentPayload?.llmDirective?.structuredScript?.scenes ||
    currentPayload?.scenes ||
    [];
  const ttsChars = audioScenes.reduce(
    (acc, sc) => acc + String(sc?.voiceoverText || '').length,
    0
  );
  recordStepUsage(jobId, 'audio_synthesis', {
    provider: AI_MODELS?.tts?.provider || 'elevenlabs',
    model:
      currentPayload?.voice?.modelId ||
      currentPayload?.llmDirective?.voiceModelId ||
      defaultVoiceModelId,
    ttsCharacters: ttsChars,
    latencyMs: Date.now() - audioStart
  });

  currentPayload = {
    ...currentPayload,
    canonicalContext,
    settings: jobSettings,
    aspectRatio: jobSettings.aspectRatio,
    visualStyle: jobSettings.visualStyle,
    mediaMode: jobSettings.mediaMode
  };

  const subtitleTimeline = subtitleTreatment === 'word' || subtitleTreatment === 'keyword'
    ? await prepareSubtitleTimeline(currentPayload) : null;

  // 3. Paso Visual: Generar imágenes, clips o movimiento silencioso
  console.log(
    `3️⃣ Ejecutando Gemini (Generación de visuales y movimiento silencioso)...`
  );
  const visualStart = Date.now();
  currentPayload = mergePipelineStepResult(
    currentPayload,
    await generateAllScenesVisuals(currentPayload),
    adminOverrides
  );

  const visualScenes =
    currentPayload?.llmDirective?.structuredScript?.scenes ||
    currentPayload?.scenes ||
    [];
  const generatedClipsCount = visualScenes.filter(
    (sc) => sc?.mediaType === 'video_clip' || sc?.mediaType === 'motion_image'
  ).length;

  recordStepUsage(jobId, 'visual_generation', {
    provider: AI_MODELS?.image?.provider || 'google-gemini',
    model: currentPayload?.visual?.model || resolvedImageModelId,
    imagesGenerated: visualScenes.length,
    latencyMs: Date.now() - visualStart
  });

  const motionSummary = currentPayload?.visual?.motionUsageSummary;
  const motionClipsCount = Number(
    currentPayload?.visual?.motionClipsGenerated ??
      currentPayload?.visual?.videoClipsGenerated ??
      generatedClipsCount
  );
  if (motionClipsCount > 0 && motionSummary) {
    recordStepUsage(jobId, 'motion_generation', {
      provider: currentPayload?.visual?.motionMockUsed
        ? 'mock-motion-cache'
        : AI_MODELS?.motion?.provider || 'google-gemini',
      model: currentPayload?.visual?.motionMockUsed
        ? 'mock-motion-cache'
        : currentPayload?.visual?.motionModel || resolvedMotionModelId,
      videoClipsGenerated: motionClipsCount,
      llmTokens: motionSummary.tokens?.total || 0,
      inputTokens: motionSummary.tokens?.input || 0,
      outputTokens: motionSummary.tokens?.outputVideo || 0,
      estimatedCostUsd: motionSummary.costUsd?.total || 0,
      latencyMs: 0
    });
  }

  // 3.5 Paso opcional de Generación de Video Base
  currentPayload = syncVideoUrlIntoPayload(currentPayload, null, adminOverrides);
  const optionalVideoFn = normalizedMediaMode === 'static_only' ? null : resolveOptionalVideoService();
  if (
    !currentPayload?.video?.videoUrl &&
    typeof optionalVideoFn === 'function'
  ) {
    console.log(`🎬 Ejecutando generador de video base antes de música...`);
    const videoGenStart = Date.now();
    const videoGenResult = await optionalVideoFn(currentPayload);
    currentPayload = syncVideoUrlIntoPayload(
      videoGenResult?.payload || videoGenResult || currentPayload,
      videoGenResult,
      adminOverrides
    );
    recordStepUsage(jobId, 'video_generation', {
      provider: currentPayload?.video?.provider || 'video-generator',
      model: currentPayload?.video?.model || 'default',
      videoClipsGenerated: motionClipsCount || visualScenes.length,
      latencyMs: Date.now() - videoGenStart
    });
  }

  // 4. Paso de Música: Seleccionar y aplicar/preparar pista de fondo
  console.log(`4️⃣ Ejecutando selector de música de fondo...`);
  const musicFn =
    musicService.applyBackgroundMusic || musicService.selectBackgroundMusic;
  if (typeof musicFn === 'function') {
    const musicStart = Date.now();
    const musicResult = await musicFn(currentPayload);
    currentPayload = syncVideoUrlIntoPayload(
      musicResult?.payload || musicResult || currentPayload,
      musicResult,
      adminOverrides
    );
    recordStepUsage(jobId, 'background_music', {
      provider: 'ffmpeg-music',
      model: currentPayload?.music?.trackKey || 'default',
      musicMixed: Boolean(
        currentPayload?.music?.applied ?? musicResult?.musicApplied
      ),
      latencyMs: Date.now() - musicStart
    });
  }

  // 5. Paso de FFmpeg: Renderizado de video final
  console.log(`5️⃣ Ejecutando FFmpeg (Renderizado de video final)...`);
  const renderStart = Date.now();
  let renderResult = await renderFinalVideo(currentPayload, subtitleTimeline);
  const actualDuration = Number(
    renderResult?.actualDurationSeconds ??
      renderResult?.durationSeconds ??
      currentPayload?.llmDirective?.structuredScript?.totalDurationSeconds ??
      targetDurationSeconds
  );
  const estimatedRenderSeconds = Math.max(
    0,
    Number(actualDuration.toFixed(2))
  );
  recordStepUsage(jobId, 'video_render', {
    provider: 'ffmpeg',
    model:
      renderResult?.resolution ||
      currentPayload?.resolvedParams?.format?.resolution ||
      jobSettings.resolution ||
      DEFAULT_PLAN_POLICY.defaultResolution ||
      '720p',
    videoClipsGenerated: motionClipsCount || visualScenes.length,
    renderDurationSeconds: estimatedRenderSeconds,
    latencyMs: Date.now() - renderStart,
    estimatedCostUsd: 0
  });

  const { payload: _omitRenderPayload, ...cleanRenderResult } =
    renderResult || {};
  currentPayload.renderResult = cleanRenderResult;
  if (renderResult?.payload && typeof renderResult.payload === 'object') {
    currentPayload = ensureResolvedParams(
      {
        ...renderResult.payload,
        renderResult: cleanRenderResult
      },
      adminOverrides
    );
  }
  delete currentPayload.config;
  delete currentPayload.visualConfig;
  if (
    currentPayload.userInputs &&
    typeof currentPayload.userInputs === 'object'
  ) {
    currentPayload.userInputs = {
      ...currentPayload.userInputs,
      aspectRatio: resolvedAspectRatio
    };
  }
  currentPayload = syncVideoUrlIntoPayload(
    currentPayload,
    renderResult,
    adminOverrides
  );
  if (renderResult?.videoFileName && currentPayload.video) {
    currentPayload.video.fileName = renderResult.videoFileName;
  }

  // 5.5 Mezclar música de fondo sobre el video ya renderizado si quedó diferida o pendiente
  const shouldApplyMusicAfterRender =
    typeof musicService.applyBackgroundMusic === 'function' &&
    Boolean(currentPayload?.video?.videoUrl) &&
    (currentPayload?.music?.deferredUntilRender === true ||
      (currentPayload?.music?.enabled !== false &&
        !currentPayload?.music?.applied));

  if (shouldApplyMusicAfterRender) {
    console.log(
      `🎵 Aplicando mezcla de música de fondo sobre el video renderizado...`
    );
    const musicPostStart = Date.now();
    const musicPostResult =
      await musicService.applyBackgroundMusic(currentPayload);

    currentPayload = syncVideoUrlIntoPayload(
      musicPostResult?.payload || musicPostResult || currentPayload,
      musicPostResult,
      adminOverrides
    );

    if (musicPostResult?.videoUrl) {
      renderResult = {
        ...renderResult,
        videoUrl: musicPostResult.videoUrl,
        videoFileName:
          musicPostResult.videoFileName || renderResult.videoFileName,
        musicApplied: Boolean(musicPostResult.musicApplied)
      };
      const { payload: _omitPostRenderPayload, ...cleanPostRenderResult } =
        renderResult;
      currentPayload.renderResult = cleanPostRenderResult;
    }

    recordStepUsage(jobId, 'background_music_mix', {
      provider: 'ffmpeg-music',
      model: currentPayload?.music?.trackKey || 'default',
      musicMixed: Boolean(
        currentPayload?.music?.applied ?? musicPostResult?.musicApplied
      ),
      latencyMs: Date.now() - musicPostStart
    });
  }

  function buildCanonicalJobDocument({
    jobId,
    rawInput = {},
    currentPayload = {},
    jobSettings = {},
    jobCapabilities = {},
    jobDiagnostics = {},
    normalizedPlan = 'free_trial',
    normalizedProduct = 'studio_lite',
    resolvedAspectRatio = '9:16',
    resolvedLlmModelId = null,
    resolvedImageModelId = null,
    defaultVoiceModelId = null,
    resolvedMotionModelId = '',
    renderResult = {},
    jobUsage = null,
    usageCostByApi = null
  }) {
    const resolvedUserId =
      currentPayload?.userId ??
      currentPayload?.meta?.userId ??
      rawInput?.userId ??
      rawInput?.meta?.userId ??
      null;

    const resolvedEmail =
      currentPayload?.email ||
      currentPayload?.meta?.email ||
      rawInput?.email ||
      rawInput?.meta?.email ||
      null;

    const resolvedTitle =
      currentPayload?.llmDirective?.structuredScript?.title ||
      currentPayload?.structuredScript?.title ||
      currentPayload?.title ||
      jobSettings?.title ||
      rawInput?.userInputs?.title ||
      rawInput?.title ||
      'Studio Lite Video';

    const scenes =
      currentPayload?.llmDirective?.structuredScript?.scenes ||
      currentPayload?.scenes ||
      [];

    const scriptProvider =
      currentPayload?.llmDirective?.provider ||
      AI_MODELS?.llm?.provider ||
      'google-gemini';
    const scriptModel =
      currentPayload?.llmDirective?.model ||
      resolvedLlmModelId ||
      resolveAiModelId('llm', { userPlan: normalizedPlan });

    const voiceProvider = AI_MODELS?.tts?.provider || 'elevenlabs';
    const voiceModel =
      currentPayload?.voice?.modelId ||
      currentPayload?.llmDirective?.voiceModelId ||
      defaultVoiceModelId ||
      resolveVoiceModelId({ userPlan: normalizedPlan });

    const imageProvider = AI_MODELS?.image?.provider || 'google-gemini';
    const imageModel =
      currentPayload?.visual?.model ||
      resolvedImageModelId ||
      resolveAiModelId('image', { userPlan: normalizedPlan });

    const motionModel =
      currentPayload?.visual?.motionModel || resolvedMotionModelId || null;
    const motionProvider = currentPayload?.visual?.motionMockUsed
      ? 'mock-motion-cache'
      : AI_MODELS?.motion?.provider || 'google-gemini';

    const musicTrackKey = currentPayload?.music?.trackKey || null;
    const musicApplied = Boolean(
      currentPayload?.music?.applied ?? renderResult?.musicApplied
    );

    const renderProvider = 'ffmpeg';
    const renderModel =
      renderResult?.resolution ||
      currentPayload?.video?.resolution ||
      jobSettings?.resolution ||
      DEFAULT_PLAN_POLICY.defaultResolution ||
      '720p';

    const sceneAssets = scenes.map((sc) => {
      const audioAsset = sc?.audio
        ? {
            ...sc.audio,
            provider: sc.audio.provider || voiceProvider,
            model: sc.audio.model || sc.audio.modelIdUsed || voiceModel
          }
        : null;

      const imageAsset = sc?.visual
        ? {
            ...sc.visual,
            provider: sc.visual.provider || imageProvider,
            model: sc.visual.model || imageModel
          }
        : null;

      const clipAsset = sc?.video
        ? {
            ...sc.video,
            includeNativeAudio: false,
            nativeAudio: false,
            provider: sc.video.provider || motionProvider,
            model: sc.video.model || motionModel
          }
        : null;

      return {
        sceneNumber: sc.sceneNumber,
        role: sc.role || 'body',
        mediaType: sc.mediaType || 'static_image',
        audio: audioAsset,
        image: imageAsset,
        clip: clipAsset
      };
    });

    const mergedAudioAsset = currentPayload?.voice?.mergedAudio
      ? {
          ...currentPayload.voice.mergedAudio,
          provider: voiceProvider,
          model: voiceModel
        }
      : null;

    const musicAsset = currentPayload?.music
      ? {
          ...currentPayload.music,
          provider: musicApplied ? 'ffmpeg-music' : 'catalog',
          model: musicTrackKey
        }
      : null;

    const finalVideoUrl =
      renderResult?.videoUrl || currentPayload?.video?.videoUrl || null;

    const finalVideoFileName =
      renderResult?.videoFileName || currentPayload?.video?.fileName || null;

    const totalCostUsd =
      Number(
        usageCostByApi?.totalEstimatedCostUsd ??
          usageCostByApi?.totalApiCostUsd ??
          usageCostByApi?.totalCostUsd ??
          jobUsage?.totalEstimatedCostUsd ??
          jobUsage?.totalCostUsd ??
          0
      ) || 0;

    const totalClipsGenerated =
      Number(
        currentPayload?.visual?.motionClipsGenerated ??
          currentPayload?.visual?.videoClipsGenerated ??
          sceneAssets.filter((s) => Boolean(s.clip)).length
      ) || 0;

    const finalDurationSeconds = Number(
      renderResult?.actualDurationSeconds ??
        renderResult?.durationSeconds ??
        jobSettings?.durationSeconds ??
        currentPayload?.llmDirective?.structuredScript?.totalDurationSeconds ??
        30
    );

    const nowIso = new Date().toISOString();

    return {
      ...(resolvedUserId ? { userId: resolvedUserId } : {}),
      ...(resolvedEmail
        ? { email: String(resolvedEmail).trim().toLowerCase() }
        : {}),
      title: resolvedTitle,
      jobId,
      status: 'completed',
      aspectRatio: resolvedAspectRatio,
      videoUrl: finalVideoUrl,
      createdAt: new Date(),

      job: {
        id: jobId,
        status: 'completed',
        product: normalizedProduct,
        plan: normalizedPlan,
        createdAt: nowIso,
        completedAt: nowIso
      },

      versioning: {
        schemaVersion: '12-block-v1',
        pipelineVersion:
          currentPayload?.versioning?.pipelineVersion || '2026.12',
        presetCategory:
          jobSettings?.presetCategory ||
          DEFAULT_PRESET_POLICY.defaultCategory ||
          'educational_and_explanatory',
        preset: resolvePresetKey(
          jobSettings?.presetKey ||
            jobSettings?.preset ||
            currentPayload?.meta?.preset ||
            'default'
        ),
        presetVariant: normalizeVariantKeySafe(
          jobSettings?.presetVariant ??
            renderResult?.presetVariant ??
            currentPayload?.video?.presetVariant ??
            null
        )
      },

      input: {
        mode: jobSettings?.mode || 'idea',
        rawContent:
          jobSettings?.userInputs?.rawContent ??
          currentPayload?.userInputs?.rawContent ??
          rawInput?.userInputs?.rawContent ??
          '',
        language: jobSettings?.language || 'en',
        narration: jobSettings?.narration || null,
        targetDurationSeconds: jobSettings?.durationSeconds || 30,
        targetScenesCount:
          jobSettings?.targetScenesCount ||
          resolveTargetSceneCountForDuration(jobSettings?.durationSeconds || 30),
        userId: resolvedUserId,
        email: resolvedEmail
      },

      settings: {
        ...jobSettings,
        mediaMode:
          currentPayload?.mediaMode || jobSettings?.mediaMode || 'static_only',
        aspectRatio: resolvedAspectRatio
      },

      capabilities: jobCapabilities || {},

      runtime: {
        renderEngine: renderProvider,
        renderProfile: renderModel,
        targetDurationSeconds: jobSettings?.durationSeconds || 30,
        durationSeconds: finalDurationSeconds,
        scenesCount: scenes.length
      },

      metrics: {
        scenesCount: scenes.length,
        targetScenesCount:
          jobSettings?.targetScenesCount ||
          resolveTargetSceneCountForDuration(jobSettings?.durationSeconds || 30),
        motionClipsGenerated: totalClipsGenerated,
        musicApplied,
        usage: jobUsage || null
      },

      costs: {
        currency: 'USD',
        totalEstimatedCostUsd: Number(totalCostUsd.toFixed(6)),
        ffmpegIncluded: false,
        breakdownByApi: usageCostByApi || null
      },

      assets: {
        script: {
          provider: scriptProvider,
          model: scriptModel,
          title: currentPayload?.llmDirective?.structuredScript?.title || null,
          scenesCount: scenes.length
        },
        audio: {
          provider: voiceProvider,
          model: voiceModel,
          merged: mergedAudioAsset
        },
        visuals: {
          provider: imageProvider,
          model: imageModel,
          motionProvider,
          motionModel,
          mediaMode:
            currentPayload?.mediaMode || jobSettings?.mediaMode || 'static_only',
          includeNativeAudio: false,
          nativeAudio: false
        },
        music: musicAsset,
        scenes: sceneAssets
      },

      output: {
        videoUrl: finalVideoUrl,
        fileName: finalVideoFileName,
        durationSeconds: finalDurationSeconds,
        width: jobSettings?.width || currentPayload?.video?.width || null,
        height: jobSettings?.height || currentPayload?.video?.height || null,
        fps:
          jobSettings?.fps ||
          currentPayload?.video?.fps ||
          DEFAULT_NARRATION.defaultFps ||
          30,
        aspectRatio: resolvedAspectRatio,
        subtitleStyle: jobSettings?.subtitles?.styleKey,
        subtitlesEnabled: Boolean(
          jobSettings?.subtitles?.enabled ?? renderResult?.subtitlesEnabled
        ),
        watermarkEnabled: Boolean(
          jobSettings?.watermark?.enabled ?? renderResult?.watermark
        )
      },

      audit: {
        persistedAt: nowIso,
        planPolicyApplied: normalizedPlan,
        productApplied: normalizedProduct
      },

      diagnostics: jobDiagnostics || {}
    };
  }

  console.log(`💾 Guardando proyecto finalizado en MongoDB Atlas...`);
  const jobUsage = getJobUsage(jobId);
  const usageCostByApi = jobUsage ? buildApiUsageBreakdown(jobUsage) : null;
  const finalAspectRatio = normalizeAspectRatio(
    currentPayload?.settings?.aspectRatio ||
      currentPayload?.resolvedParams?.format?.aspectRatio ||
      currentPayload?.videoConfig?.aspectRatio ||
      currentPayload?.aspectRatio ||
      resolvedAspectRatio
  );

  const persistenceDoc = sanitizeVideoPersistencePayload(
    buildCanonicalJobDocument({
      jobId,
      rawInput,
      currentPayload,
      jobSettings,
      jobCapabilities,
      jobDiagnostics,
      normalizedPlan,
      normalizedProduct,
      resolvedAspectRatio: finalAspectRatio,
      resolvedLlmModelId,
      resolvedImageModelId,
      defaultVoiceModelId,
      resolvedMotionModelId,
      renderResult,
      jobUsage,
      usageCostByApi
    })
  );

  return persistenceDoc;
}

module.exports = {
  resolveParametersSafe,
  preparePipeline,
  runCompletePipeline
};
