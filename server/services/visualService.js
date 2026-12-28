// services/visualService.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const {
  AI_MODELS,
  PRESETS,
  PRESET_VARIANTS,
  VISUAL_STYLES: GLOBAL_VISUAL_STYLES,
  PLAN_POLICIES,
  VISUAL_DEFAULTS,
  resolveAiModelId,
  resolvePresetKey,
  resolvePresetVariant
} = require('../config/globals');
const pipelineRegistry = require('../config/params/pipelineRegistry');
const { buildJobSettings } = require('../config/params/buildJobSettings');
const {
  normalizeVisualStyleKey,
  normalizeVisualMediaModeKey,
  requireStudioLiteMediaMode,
  resolveStudioLiteMotionLimit,
  resolveStudioLiteSceneMediaType
} = require('../config/params/visualFormatParams');
const {
  clampNumber,
  normalizeKey,
  normalizeMediaMode,
  resolvePlanPolicy,
  isVideoClipMode,
  getAspectDimensions,
  ensurePayloadResolvedParams,
  retryWithBackoff
} = require('../utils/sharedHelpers');
const { generateMotionBatch } = require('./motionService');
const { generateShortVideoClipsBatch } = require('./videoClipService');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const IMAGE_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'images');
const VIDEO_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'videos');

const DEFAULT_PLAN_POLICY = PLAN_POLICIES?.free_trial || {};
const VISUAL_STYLES =
  GLOBAL_VISUAL_STYLES && typeof GLOBAL_VISUAL_STYLES === 'object'
    ? GLOBAL_VISUAL_STYLES
    : {};

const DEFAULT_IMAGE_MODEL =
  AI_MODELS?.image?.defaultModelId ||
  process.env.GEMINI_IMAGE_MODEL ||
  'gemini-2.5-flash-image';
const DEFAULT_MOTION_MODEL =
  AI_MODELS?.motion?.defaultModelId ||
  process.env.GEMINI_MOTION_IMAGE_MODEL ||
  '';
const DEFAULT_VIDEO_CLIP_MODEL =
  AI_MODELS?.videoClip?.defaultModelId ||
  process.env.GEMINI_VIDEO_CLIP_MODEL ||
  DEFAULT_MOTION_MODEL;
const DEFAULT_ASPECT_RATIO = DEFAULT_PLAN_POLICY.defaultAspectRatio || '9:16';
const DEFAULT_MEDIA_MODE = DEFAULT_PLAN_POLICY.defaultMediaMode || 'static_only';
const DEFAULT_VISUAL_STYLE =
  (Array.isArray(DEFAULT_PLAN_POLICY.allowedVisualStyles) &&
    DEFAULT_PLAN_POLICY.allowedVisualStyles[0]) ||
  'minimalist_flat';

[IMAGE_OUTPUT_DIR, VIDEO_OUTPUT_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const PRESETS_ALLOWING_IMAGE_TEXT = new Set(
  VISUAL_DEFAULTS?.presetsAllowingImageText || ['mr_beast']
);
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

function resolveMimeType(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function resolveMaxMotionImagesPerVideo(
  userPlan = 'free_trial',
  overrides = {}
) {
  if (typeof pipelineRegistry?.resolveMaxMotionImagesPerVideo === 'function') {
    return pipelineRegistry.resolveMaxMotionImagesPerVideo(userPlan, overrides);
  }

  const planKey = normalizeKey(
    userPlan,
    {},
    PLAN_POLICIES || {},
    'free_trial'
  );
  if (overrides && typeof overrides[planKey] === 'number') {
    return overrides[planKey];
  }

  const policyLimit = PLAN_POLICIES?.[planKey]?.maxMotionImagesPerVideo;
  if (typeof policyLimit === 'number' || policyLimit === Infinity) {
    return policyLimit;
  }

  return DEFAULT_PLAN_POLICY.maxMotionImagesPerVideo ?? 0;
}

function resolveParametersSafe(payload = {}, adminOverrides = {}) {
  if (typeof buildJobSettings === 'function') {
    return buildJobSettings({ ...payload, adminOverrides });
  }
  if (typeof pipelineRegistry?.resolvePipelineParameters === 'function') {
    return pipelineRegistry.resolvePipelineParameters(payload, adminOverrides);
  }
  return {};
}

function resolveSceneMediaTypeSafe(
  mediaModeConfig = {},
  sceneRole = 'body',
  explicitSceneMedia = null
) {
  const rawModeKey =
    typeof mediaModeConfig === 'string'
      ? mediaModeConfig
      : mediaModeConfig?.key || mediaModeConfig?.mode || DEFAULT_MEDIA_MODE;
  const modeKey =
    typeof normalizeVisualMediaModeKey === 'function'
      ? normalizeVisualMediaModeKey(rawModeKey)
      : normalizeMediaMode(rawModeKey, DEFAULT_MEDIA_MODE);

  if (
    isVideoClipMode(rawModeKey) ||
    isVideoClipMode(modeKey) ||
    explicitSceneMedia === 'video_clip'
  ) {
    return 'video_clip';
  }

  if (modeKey === 'static_only') {
    return 'static_image';
  }

  if (modeKey === 'motion_image') {
    return 'motion_image';
  }

  if (typeof pipelineRegistry?.resolveSceneMediaType === 'function') {
    return pipelineRegistry.resolveSceneMediaType(
      mediaModeConfig,
      sceneRole,
      explicitSceneMedia
    );
  }

  if (
    explicitSceneMedia === 'motion_image' ||
    explicitSceneMedia === 'static_image'
  ) {
    if (
      explicitSceneMedia === 'motion_image' &&
      modeKey !== 'motion_image' &&
      modeKey !== 'mixed'
    ) {
      return 'static_image';
    }
    return explicitSceneMedia;
  }

  const roleMap = mediaModeConfig?.sceneRoleMediaMap;
  if (roleMap && typeof roleMap === 'object') {
    return (
      roleMap[sceneRole] ||
      mediaModeConfig?.defaultSceneMedia ||
      'static_image'
    );
  }
  return mediaModeConfig?.defaultSceneMedia || 'static_image';
}

function applyPlanMotionBudgetSafe(
  scenes = [],
  {
    userPlan = 'free_trial',
    mediaModeKey = DEFAULT_MEDIA_MODE,
    maxMotionByPlanOverrides = {},
    maxMotion
  } = {}
) {
  if (maxMotion === undefined && typeof pipelineRegistry?.applyPlanMotionBudget === 'function') {
    try {
      return pipelineRegistry.applyPlanMotionBudget(scenes, {
        userPlan,
        mediaModeKey,
        maxMotionByPlanOverrides
      });
    } catch (_) {
      // Fallback local si ocurre dependencia circular
    }
  }

  const normalizedMode = normalizeMediaMode(mediaModeKey, DEFAULT_MEDIA_MODE);
  const list = Array.isArray(scenes) ? scenes : [];
  if (normalizedMode === 'static_only' || isVideoClipMode(normalizedMode)) {
    return list.map((sc) => ({
      ...sc,
      mediaType: isVideoClipMode(normalizedMode)
        ? 'video_clip'
        : sc.mediaType === 'motion_image'
          ? 'static_image'
          : sc.mediaType
    }));
  }

  const maxAllowed = maxMotion ?? resolveMaxMotionImagesPerVideo(
    userPlan,
    maxMotionByPlanOverrides
  );
  if (!Number.isFinite(maxAllowed) && maxAllowed === Infinity) {
    return list;
  }
  if (maxAllowed <= 0) {
    return list.map((sc) => ({
      ...sc,
      mediaType: sc.mediaType === 'motion_image' ? 'static_image' : sc.mediaType
    }));
  }

  let usedCount = 0;
  return list.map((sc) => {
    if (sc.mediaType !== 'motion_image') return sc;
    if (usedCount < maxAllowed) {
      usedCount += 1;
      return sc;
    }
    return {
      ...sc,
      mediaType: 'static_image'
    };
  });
}

function extractModelString(candidate, fallback = DEFAULT_IMAGE_MODEL) {
  let extracted = '';
  if (typeof candidate === 'string' && candidate.trim()) {
    extracted = candidate.trim();
  } else if (candidate && typeof candidate === 'object') {
    const nested =
      candidate.defaultModelId ||
      candidate.modelId ||
      candidate.model ||
      candidate.fallbackModelId ||
      candidate.id ||
      candidate.name;
    if (typeof nested === 'string' && nested.trim()) {
      extracted = nested.trim();
    }
  }

  if (!extracted) return fallback;
  if (extracted.startsWith('imagen-')) return DEFAULT_IMAGE_MODEL;
  return extracted.replace(/^models\//, '');
}

function normalizeAspectRatio(rawRatio, fallback = DEFAULT_ASPECT_RATIO) {
  const candidate = String(rawRatio || '').trim();
  if (ALLOWED_ASPECT_RATIOS.has(candidate)) {
    return candidate;
  }
  return ALLOWED_ASPECT_RATIOS.has(fallback) ? fallback : DEFAULT_ASPECT_RATIO;
}

function normalizePresetForVisual(rawPreset) {
  const resolved = resolvePresetKey(rawPreset || 'default');
  return PRESETS?.[resolved] ? resolved : 'default';
}

function resolveVariantForVisual(rawVariant) {
  if (!rawVariant) return null;
  if (typeof resolvePresetVariant === 'function') {
    const resolved = resolvePresetVariant(rawVariant);
    return resolved && PRESET_VARIANTS?.[resolved] ? resolved : null;
  }
  return null;
}

function getStyleEntry(styleKey, resolvedStyle = null, useResolvedStyle = false) {
  if (useResolvedStyle) return resolvedStyle;
  const normalizedKey = normalizeVisualStyleKey(
    styleKey || resolvedStyle?.key || DEFAULT_VISUAL_STYLE
  );
  const fromGlobals =
    VISUAL_STYLES[normalizedKey] || VISUAL_STYLES[DEFAULT_VISUAL_STYLE] || {};
  return {
    ...(typeof resolvedStyle === 'object' && resolvedStyle
      ? resolvedStyle
      : {}),
    ...fromGlobals,
    key: fromGlobals.key || resolvedStyle?.key || normalizedKey
  };
}

function resolveJobId(masterPayload, scenes) {
  if (masterPayload?.canonicalContext?.jobId) {
    return masterPayload.canonicalContext.jobId;
  }
  if (masterPayload?.meta?.jobId) {
    return masterPayload.meta.jobId;
  }
  const firstAudioFile = scenes.find((s) => s?.audio?.fileName)?.audio
    ?.fileName;
  if (firstAudioFile) {
    const match = firstAudioFile.match(/^(.+)_scene_\d+\.[^.]+$/);
    if (match?.[1]) return match[1];
  }
  return `job_${Date.now()}`;
}

function buildSceneImagePrompt(
  scene,
  structuredScript,
  {
    styleModifier = '',
    styleAnchor = '',
    negativeStyleGuard = '',
    presetKey = 'default',
    resolvedStyle = null,
    useResolvedStyle = false,
    resolvedFormat = null,
    mediaType = 'static_image',
    compactRetry = false
  } = {}
) {
  const styleEntry = getStyleEntry(
    resolvedStyle?.key || VISUAL_STYLES[presetKey]?.key || DEFAULT_VISUAL_STYLE,
    resolvedStyle,
    useResolvedStyle
  );
  const effectiveStyleAnchor =
    styleAnchor || styleEntry.styleAnchor || styleEntry.promptAnchor || '';
  const effectiveNegativeGuard =
    negativeStyleGuard || styleEntry.negativeStyleGuard || '';

  const stylePrefix = [
    effectiveStyleAnchor || styleEntry.promptAnchor,
    styleEntry.lightingAndTexture
  ]
    .filter(Boolean)
    .join('. ');

  const bibleSummary = String(
    structuredScript?.characterAndStyleBible || ''
  ).trim();
  const sceneCharSpec = String(scene?.characterSpec || '').trim();
  const sceneAction = String(
    scene?.visualPrompt || scene?.imagePrompt || scene?.voiceoverText || ''
  ).trim();

  const fullBleedGuard = VISUAL_DEFAULTS.fullBleedGuard;

  if (compactRetry) {
    return [
      styleModifier || stylePrefix,
      bibleSummary ? `Identity: ${bibleSummary}` : '',
      sceneCharSpec ? `Outfit & hair: ${sceneCharSpec}` : '',
      sceneAction || `Scene ${scene?.sceneNumber || ''}`,
      fullBleedGuard,
      'no text, no words, no captions'
    ]
      .filter(Boolean)
      .join('. ');
  }

  const parts = [];

  if (stylePrefix) {
    parts.push(`Mandatory visual style: ${stylePrefix}`);
  }

  if (bibleSummary) {
    parts.push(`Character & world consistency: ${bibleSummary}`);
  }

  if (sceneCharSpec) {
    parts.push(`Exact character & outfit for this scene: ${sceneCharSpec}`);
  }

  if (sceneAction) {
    parts.push(
      `Scene ${scene?.sceneNumber || ''} (${scene?.role || 'body'}) action: ${sceneAction}`
    );
  }

  if (styleModifier) {
    parts.push(`Style override: ${styleModifier}`);
  }

  if (resolvedFormat?.promptFraming) {
    parts.push(`Framing: ${resolvedFormat.promptFraming}`);
  }

  if (mediaType === 'motion_image') {
    parts.push(
      'Composition ready for smooth silent camera motion or parallax while keeping key subjects intact'
    );
  } else if (mediaType === 'video_clip') {
    parts.push(
      'Strong keyframe composition with clear subject posture and room for natural silent motion'
    );
  }

  const normalizedPreset = normalizePresetForVisual(presetKey);
  const allowsText =
    typeof styleEntry.allowTextInImage === 'boolean'
      ? styleEntry.allowTextInImage ||
        PRESETS_ALLOWING_IMAGE_TEXT.has(normalizedPreset)
      : PRESETS_ALLOWING_IMAGE_TEXT.has(normalizedPreset);

  if (!allowsText) {
    parts.push(
      `Visual composition rule: ${fullBleedGuard}; purely visual scene with no text, no words, no letters, no captions, no banners, and no UI overlays inside the image`
    );
  } else {
    parts.push(`Visual composition rule: ${fullBleedGuard}`);
  }

  const combinedAvoid = [
    effectiveNegativeGuard,
    structuredScript?.styleGuide?.avoidStyles,
    ...(VISUAL_DEFAULTS.defaultAvoidArtifacts || [])
  ]
    .filter(Boolean)
    .join('; ');

  if (combinedAvoid) {
    parts.push(`Strictly avoid: ${combinedAvoid}`);
  }

  return parts.filter(Boolean).join('. ');
}

function buildMotionPromptFromScene(
  scene = {},
  structuredScript = {},
  options = {}
) {
  const BLOCKED_NAME_PATTERNS = [
    /\b(?:ana|anne)\s+frank\b/gi,
    /\b(?:otto|margot|edith)\s+frank\b/gi,
    /\bhitler\b/gi,
    /\b(?:ana|anne|otto|margot|edith)\b/gi
  ];

  function sanitizeMotionSubjectText(rawText = '') {
    if (!rawText || typeof rawText !== 'string') return '';
    let cleaned = rawText;
    for (const pattern of BLOCKED_NAME_PATTERNS) {
      cleaned = cleaned.replace(pattern, 'the person');
    }
    return cleaned
      .replace(
        /\b(?:the person's|their)\s+(?:diary|journal)\b/gi,
        'a handwritten notebook'
      )
      .replace(/\b(?:the person|they)\b/gi, 'a character in the scene')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const explicitMotion = sanitizeMotionSubjectText(
    String(scene?.motionPrompt || '').trim()
  );
  if (explicitMotion) {
    return `${explicitMotion}. Silent motion clip only, no audio, no sound effects, no dialogue, no background music, no text overlays.`;
  }

  const baseAction = sanitizeMotionSubjectText(
    String(
      scene?.visualPrompt ||
        scene?.imagePrompt ||
        scene?.imageDescription ||
        scene?.voiceoverText ||
        ''
    ).trim()
  );
  const styleAnchor = sanitizeMotionSubjectText(
    String(
      options?.styleAnchor || structuredScript?.styleGuide?.styleAnchor || ''
    ).trim()
  );
  const negativeStyleGuard = String(options?.negativeStyleGuard || '').trim();
  const aspectRatio = options?.aspectRatio || DEFAULT_ASPECT_RATIO;

  return [
    `Animate this exact ${aspectRatio} reference image with smooth, natural, silent motion inside the frame`,
    baseAction
      ? `Motion focus: ${baseAction}`
      : 'Subtle environmental movement, shifting light, and natural subject motion',
    styleAnchor ? `Keep visual style consistent: ${styleAnchor}` : '',
    'Strictly silent visual output with no audio track, no sound effects, no background music, no spoken voice, and no text overlays',
    negativeStyleGuard ? `Avoid: ${negativeStyleGuard}` : ''
  ]
    .filter(Boolean)
    .join('. ');
}

function inspectEmptyImageResponse(response) {
  const candidate = response?.candidates?.[0];
  const finishReason = candidate?.finishReason || 'UNKNOWN';
  const blockReason = response?.promptFeedback?.blockReason || null;
  const parts = candidate?.content?.parts || [];
  const textSnippets = parts
    .map((p) => (typeof p?.text === 'string' ? p.text.trim() : ''))
    .filter(Boolean)
    .join(' | ')
    .slice(0, 180);

  return { finishReason, blockReason, textSnippets };
}

async function generateSceneImage({
  prompt,
  fallbackPrompt = '',
  aspectRatio = DEFAULT_ASPECT_RATIO,
  jobId,
  sceneNumber,
  modelId = null,
  anchorImagePath = null,
  maxRetries = VISUAL_DEFAULTS.imageMaxRetries,
  retryDelayMs = VISUAL_DEFAULTS.imageRetryDelayMs
}) {
  const explicitClean = extractModelString(modelId, '');
  const resolvedFromGlobals = resolveAiModelId('image', {
    explicitModelId: explicitClean || null
  });
  const resolvedImageModel = extractModelString(
    explicitClean || resolvedFromGlobals,
    DEFAULT_IMAGE_MODEL
  );

  const { result } = await retryWithBackoff(
    async ({ attempt }) => {
      const promptToUse =
        attempt > 1 && fallbackPrompt ? fallbackPrompt : prompt;

      if (attempt === 1) {
        console.log(
          `   🎨 [${resolvedImageModel}] Generando escena ${sceneNumber} (${aspectRatio})...`
        );
      } else {
        console.log(
          `   🔁 [${resolvedImageModel}] Reintento ${attempt}/${maxRetries} para escena ${sceneNumber} (${aspectRatio})${attempt > 1 && fallbackPrompt ? ' [prompt simplificado]' : ''}...`
        );
      }

      const contents = [];
      if (anchorImagePath && fs.existsSync(anchorImagePath)) {
        const mimeType = resolveMimeType(anchorImagePath);
        contents.push({
          inlineData: {
            data: fs.readFileSync(anchorImagePath).toString('base64'),
            mimeType
          }
        });
        contents.push({
          text: `Light style/identity reference only: keep the same person's general identity and overall visual style if a person appears, while adapting framing, camera angle, setting, and props to match this specific scene:\n${promptToUse}`
        });
      } else {
        contents.push({ text: promptToUse });
      }

      const response = await ai.models.generateContent({
        model: resolvedImageModel,
        contents,
        config: {
          responseModalities: ['IMAGE'],
          imageConfig: {
            aspectRatio
          }
        }
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find(
        (part) => part.inlineData && part.inlineData.data
      );

      if (!imagePart) {
        const diag = inspectEmptyImageResponse(response);
        console.warn(
          `   🔎 [gemini_image_scene_${sceneNumber}] Sin imagen (finishReason=${diag.finishReason}${diag.blockReason ? `, blockReason=${diag.blockReason}` : ''}${diag.textSnippets ? `, texto="${diag.textSnippets}"` : ''})`
        );
        throw new Error(
          `Gemini no devolvió datos de imagen para la escena ${sceneNumber}.`
        );
      }

      const buffer = Buffer.from(imagePart.inlineData.data, 'base64');
      const fileName = `${jobId}_scene_${sceneNumber}.jpg`;
      const filePath = path.join(IMAGE_OUTPUT_DIR, fileName);

      fs.writeFileSync(filePath, buffer);

      return {
        fileName,
        filePath,
        imageUrl: `/images/${fileName}`,
        provider: resolvedImageModel,
        aspectRatio,
        promptUsed: promptToUse
      };
    },
    {
      maxRetries,
      baseDelayMs: retryDelayMs,
      timeoutMs: VISUAL_DEFAULTS.imageTimeoutMs,
      label: `gemini_image_scene_${sceneNumber}`
    }
  );

  return result;
}

async function generateAllScenesVisuals(rawPayload) {
  const masterPayload = ensurePayloadResolvedParams(
    rawPayload?.payload || rawPayload?.data || rawPayload
  );

  const resolvedParams = masterPayload.resolvedParams || {};
  const settings = masterPayload?.settings || rawPayload?.settings || {};
  const canonicalContext = masterPayload?.canonicalContext || {};

  const userPlan =
    canonicalContext?.plan ||
    settings?.planApplied ||
    resolvedParams?.planKey ||
    resolvedParams?.meta?.userPlan ||
    'free_trial';
  const studioLite = (canonicalContext.product || masterPayload.meta?.product ||
    masterPayload.product || 'studio_lite') === 'studio_lite';
  const resolvedFormat = resolvedParams?.format || null;
  const resolvedVisualFormat = resolvedParams?.visualFormat || null;
  const resolvedStyle = resolvedVisualFormat?.style || null;
  const resolvedMediaMode = resolvedVisualFormat?.mediaMode || null;

  const rawAspectRatio =
    canonicalContext?.aspectRatio ||
    settings.aspectRatio ||
    resolvedFormat?.aspectRatio ||
    DEFAULT_ASPECT_RATIO;

  const aspectRatio = normalizeAspectRatio(
    rawAspectRatio,
    DEFAULT_ASPECT_RATIO
  );

  const presetKey =
    canonicalContext?.preset ||
    settings?.presetKey ||
    resolvedParams?.preset?.key ||
    masterPayload?.userInputs?.preset ||
    'default';

  const normalizedPreset = normalizePresetForVisual(presetKey);
  const presetVariant = resolveVariantForVisual(
    canonicalContext?.presetVariant ||
      settings?.presetVariant ||
      resolvedParams?.presetVariant ||
      masterPayload?.userInputs?.presetVariant ||
      masterPayload?.userInputs?.variant ||
      null
  );
  const variantDef = presetVariant ? PRESET_VARIANTS?.[presetVariant] : null;

  const visualStyleKey =
    canonicalContext?.visualStyle ||
    settings.visualStyle ||
    resolvedStyle?.key ||
    variantDef?.visualStyle ||
    DEFAULT_VISUAL_STYLE;
  const useResolvedStyle = canonicalContext.product === 'studio_lite' &&
    resolvedStyle?.key === canonicalContext.visualStyle && Boolean(resolvedStyle?.key);
  const styleEntry = getStyleEntry(visualStyleKey, resolvedStyle, useResolvedStyle);
  const visualStyle = styleEntry.key;

  const resolution =
    canonicalContext?.resolution ||
    settings.resolution ||
    resolvedFormat?.resolution ||
    '720p';

  const dims = getAspectDimensions(aspectRatio, resolution);
  const width =
    Number(settings.width) > 0
      ? Number(settings.width)
      : Number(resolvedFormat?.width) > 0
        ? Number(resolvedFormat.width)
        : dims.width;

  const height =
    Number(settings.height) > 0
      ? Number(settings.height)
      : Number(resolvedFormat?.height) > 0
        ? Number(resolvedFormat.height)
        : dims.height;

  const styleAnchor =
    settings.styleAnchor ||
    styleEntry.styleAnchor ||
    styleEntry.promptAnchor ||
    '';

  const negativeStyleGuard =
    settings.negativeStyleGuard || styleEntry.negativeStyleGuard || '';

  const rawMediaMode =
    canonicalContext?.mediaMode ||
    settings.mediaMode ||
    resolvedMediaMode?.key ||
    DEFAULT_MEDIA_MODE;

  const planPolicy = resolvePlanPolicy(userPlan);
  const effectiveMediaModeKey = studioLite
    ? requireStudioLiteMediaMode({ ...masterPayload, mediaMode: rawMediaMode }, planPolicy)
    : typeof normalizeVisualMediaModeKey === 'function'
      ? normalizeVisualMediaModeKey(rawMediaMode)
      : normalizeMediaMode(rawMediaMode, DEFAULT_MEDIA_MODE);
  const isShortVideoClipsMode =
    isVideoClipMode(rawMediaMode) ||
    isVideoClipMode(effectiveMediaModeKey) ||
    Boolean(masterPayload?.mediaGeneration?.useShortVideoClipsService);

  const structuredScript =
    masterPayload?.llmDirective?.structuredScript ||
    masterPayload?.structuredScript ||
    (Array.isArray(masterPayload?.scenes) ? masterPayload : null);

  if (!structuredScript || !Array.isArray(structuredScript.scenes)) {
    throw new Error(
      'El payload no contiene llmDirective.structuredScript.scenes válido.'
    );
  }

  const jobId = resolveJobId(masterPayload, structuredScript.scenes);

  const styleModifier =
    masterPayload?.visualConfig?.stylePromptModifier ||
    masterPayload?.userInputs?.visualStyleModifier ||
    '';

  const explicitOverride = extractModelString(
    canonicalContext?.models?.image ||
      masterPayload?.visualConfig?.modelId ||
      masterPayload?.visual?.modelId,
    ''
  );
  const fromResolvedParams = extractModelString(
    resolvedParams?.models?.image,
    ''
  );
  const fromGlobals = extractModelString(
    resolveAiModelId('image', {
      explicitModelId: explicitOverride || null,
      preset: normalizedPreset,
      userPlan
    }),
    ''
  );

  const resolvedImageModel = extractModelString(
    explicitOverride || fromResolvedParams || fromGlobals,
    DEFAULT_IMAGE_MODEL
  );

  const explicitMotionOverride = extractModelString(
    canonicalContext?.models?.motion ||
      masterPayload?.visualConfig?.motionModelId ||
      masterPayload?.visual?.motionModelId,
    ''
  );
  const fromResolvedMotionParams = extractModelString(
    resolvedParams?.models?.motion,
    ''
  );
  const resolvedMotionModel = extractModelString(
    resolveAiModelId('motion', {
      explicitModelId:
        explicitMotionOverride || fromResolvedMotionParams || null,
      preset: normalizedPreset,
      userPlan
    }),
    DEFAULT_MOTION_MODEL
  );

  const explicitVideoClipOverride = extractModelString(
    masterPayload?.visualConfig?.videoClipModelId ||
      masterPayload?.mediaGeneration?.videoClipModelId ||
      masterPayload?.visual?.videoClipModelId,
    ''
  );
  const resolvedVideoClipModel = extractModelString(
    resolveAiModelId('videoClip', {
      explicitModelId: explicitVideoClipOverride || null,
      preset: normalizedPreset,
      userPlan
    }),
    DEFAULT_VIDEO_CLIP_MODEL || resolvedMotionModel
  );

  if (isShortVideoClipsMode) {
    console.log(
      `🚀 [Visuals -> videoClipService] Generando ${structuredScript.scenes.length} short video clips SILENCIOSOS (includeNativeAudio=false | Aspect Ratio: ${aspectRatio} | Style: ${visualStyle}) para Job: ${jobId}...`
    );

    const clipConcurrency = clampNumber(
      Number(
        process.env.VIDEO_CLIP_CONCURRENCY ||
          VISUAL_DEFAULTS.defaultVideoClipConcurrency
      ),
      1,
      4,
      0
    );

    const clipBatch = await generateShortVideoClipsBatch({
      jobId,
      scenes: structuredScript.scenes,
      structuredScript,
      aspectRatio,
      resolution,
      styleAnchor,
      negativeStyleGuard,
      includeNativeAudio: false,
      concurrency: clipConcurrency,
      modelId: resolvedVideoClipModel,
      preset: normalizedPreset,
      userPlan
    });

    const updatedClipScenes = [];
    for (const scene of structuredScript.scenes) {
      const clipRes =
        clipBatch?.resultsBySceneNumber?.[scene.sceneNumber] || null;
      const hasValidClip = Boolean(
        clipRes && (clipRes.videoUrl || clipRes.filePath)
      );

      if (hasValidClip) {
        updatedClipScenes.push({
          ...scene,
          mediaType: 'video_clip',
          video: {
            ...(scene.video || {}),
            ...clipRes,
            includeNativeAudio: false,
            nativeAudio: false,
            mediaType: 'video_clip'
          }
        });
      } else {
        const fallbackPrompt = buildSceneImagePrompt(scene, structuredScript, {
          styleModifier,
          styleAnchor,
          negativeStyleGuard,
          presetKey: normalizedPreset,
          resolvedStyle: styleEntry,
          useResolvedStyle,
          resolvedFormat: {
            ...(resolvedFormat || {}),
            width,
            height,
            aspectRatio
          },
          mediaType: 'static_image',
          compactRetry: true
        });
        const imgFallback = await generateSceneImage({
          prompt: fallbackPrompt,
          aspectRatio,
          jobId,
          sceneNumber: scene.sceneNumber,
          modelId: resolvedImageModel
        });
        updatedClipScenes.push({
          ...scene,
          imageUrl: imgFallback?.imageUrl || null,
          mediaType: 'static_image',
          visual: {
            ...(masterPayload.visual || {}),
            ...(scene?.visual || {}),
            imageUrl: imgFallback?.imageUrl || null,
            url: imgFallback?.imageUrl || null,
            fileName: imgFallback?.fileName || null,
            filePath: imgFallback?.filePath || null,
            provider: resolvedImageModel,
            jobId,
            aspectRatio,
            width,
            height,
            visualStyle,
            mediaMode: effectiveMediaModeKey
          },
          clip: null
        });
      }
    }

    return {
      ...masterPayload,
      aspectRatio,
      meta: {
        ...(masterPayload.meta || {}),
        jobId,
        preset: normalizedPreset,
        ...(presetVariant ? { presetVariant } : {}),
        aspectRatio,
        visualStyle,
        mediaMode: effectiveMediaModeKey
      },
      videoConfig: {
        ...(masterPayload.videoConfig || {}),
        preset: normalizedPreset,
        ...(presetVariant ? { presetVariant } : {}),
        aspectRatio,
        visualStyle,
        mediaMode: effectiveMediaModeKey
      },
      visual: {
        ...(masterPayload.visual || {}),
        provider: resolvedImageModel,
        motionModel: resolvedMotionModel,
        videoClipModel: resolvedVideoClipModel,
        jobId,
        preset: normalizedPreset,
        ...(presetVariant ? { presetVariant } : {}),
        aspectRatio,
        visualStyle,
        mediaMode: effectiveMediaModeKey,
        includeNativeAudio: false,
        nativeAudio: false,
        videoClipsGenerated: clipBatch?.succeeded || 0,
        motionClipsGenerated: clipBatch?.succeeded || 0,
        motionMockUsed: false,
        motionUsageSummary: clipBatch?.usageCostSummary || null
      },
      ...(masterPayload.llmDirective
        ? {
            llmDirective: {
              ...masterPayload.llmDirective,
              structuredScript: {
                ...structuredScript,
                scenes: updatedClipScenes
              }
            }
          }
        : {}),
      ...(masterPayload.structuredScript
        ? {
            structuredScript: {
              ...structuredScript,
              scenes: updatedClipScenes
            }
          }
        : {}),
      ...(Array.isArray(masterPayload.scenes)
        ? { scenes: updatedClipScenes }
        : {})
    };
  }

  const maxMotionBudget = studioLite
    ? resolveStudioLiteMotionLimit(planPolicy, settings.maxMotionImagesPerVideo)
    : typeof settings.maxMotionImagesPerVideo === 'number' ||
      settings.maxMotionImagesPerVideo === Infinity
      ? settings.maxMotionImagesPerVideo
      : resolveMaxMotionImagesPerVideo(userPlan);

  const normalizedInputScenes = structuredScript.scenes.map((sc) => {
    const requestedType = studioLite
      ? resolveStudioLiteSceneMediaType(effectiveMediaModeKey, sc.role, sc.mediaType)
      : effectiveMediaModeKey === 'motion_image'
        ? 'motion_image'
        : effectiveMediaModeKey === 'static_only'
          ? 'static_image'
          : sc.mediaType ||
            resolveSceneMediaTypeSafe(
              resolvedMediaMode || { key: effectiveMediaModeKey },
              sc.role || 'body',
              sc.mediaType
            );

    return {
      ...sc,
      mediaType:
        requestedType === 'motion_image' && maxMotionBudget <= 0
          ? 'static_image'
          : requestedType
    };
  });

  const budgetedScenes = applyPlanMotionBudgetSafe(normalizedInputScenes, {
    userPlan,
    mediaModeKey: effectiveMediaModeKey,
    maxMotion: studioLite ? maxMotionBudget : undefined
  });

  console.log(
    `🚀 [Visuals] Generando ${budgetedScenes.length} imágenes con ${resolvedImageModel} (Aspect Ratio: ${aspectRatio} | Style: ${visualStyle} | MediaMode: ${effectiveMediaModeKey} | MotionBudget: ${maxMotionBudget}) para Job: ${jobId}...`
  );

  const preparedVisualScenes = [];
  const motionQueue = [];
  let referenceAnchorImagePath = null;

  for (const scene of budgetedScenes) {
    // The Studio Lite budget assigns the final dispatch media type.
    const resolvedMediaType = studioLite ? scene.mediaType : resolveSceneMediaTypeSafe(
      resolvedMediaMode || { key: effectiveMediaModeKey },
      scene.role || 'body',
      scene.mediaType || null
    );

    const enhancedPrompt = buildSceneImagePrompt(scene, structuredScript, {
      styleModifier,
      styleAnchor,
      negativeStyleGuard,
      presetKey: normalizedPreset,
      resolvedStyle: styleEntry,
      useResolvedStyle,
      resolvedFormat: {
        ...(resolvedFormat || {}),
        width,
        height,
        aspectRatio
      },
      mediaType: resolvedMediaType,
      compactRetry: false
    });

    const compactFallbackPrompt = buildSceneImagePrompt(scene, structuredScript, {
      styleModifier,
      styleAnchor,
      negativeStyleGuard,
      presetKey: normalizedPreset,
      resolvedStyle: styleEntry,
      useResolvedStyle,
      resolvedFormat: {
        ...(resolvedFormat || {}),
        width,
        height,
        aspectRatio
      },
      mediaType: resolvedMediaType,
      compactRetry: true
    });

    console.log(
      `   ✨ Prompt enriquecido escena ${scene.sceneNumber} [${resolvedMediaType}]: "${enhancedPrompt.slice(0, 80)}..."`
    );

    const visualResult = await generateSceneImage({
      prompt: enhancedPrompt,
      fallbackPrompt: compactFallbackPrompt,
      aspectRatio,
      jobId,
      sceneNumber: scene.sceneNumber,
      modelId: resolvedImageModel,
      anchorImagePath: referenceAnchorImagePath
    });

    if (!referenceAnchorImagePath && visualResult?.fileName) {
      referenceAnchorImagePath = path.join(
        IMAGE_OUTPUT_DIR,
        visualResult.fileName
      );
    }

    const motionPrompt =
      resolvedMediaType === 'motion_image'
        ? buildMotionPromptFromScene(scene, structuredScript, {
            styleAnchor,
            negativeStyleGuard,
            aspectRatio
          })
        : '';

    if (resolvedMediaType === 'motion_image') {
      motionQueue.push({
        sceneNumber: scene.sceneNumber,
        imagePath: path.join(IMAGE_OUTPUT_DIR, visualResult.fileName),
        motionPrompt,
        includeNativeAudio: false,
        nativeAudio: false,
        modelId: resolvedMotionModel,
        preset: normalizedPreset,
        userPlan
      });
    }

    preparedVisualScenes.push({
      scene,
      resolvedMediaType,
      visualResult,
      motionPrompt
    });
  }

  const motionConcurrency = clampNumber(
    Number(
      process.env.MOTION_CONCURRENCY || VISUAL_DEFAULTS.defaultMotionConcurrency
    ),
    1,
    4,
    0
  );

  const motionBatchReport =
    motionQueue.length > 0
      ? await generateMotionBatch({
          jobId,
          scenes: motionQueue,
          aspectRatio,
          includeNativeAudio: false,
          nativeAudio: false,
          concurrency: motionConcurrency,
          maxRetries: VISUAL_DEFAULTS.motionMaxRetries,
          modelId: resolvedMotionModel,
          preset: normalizedPreset,
          userPlan
        })
      : null;

  const updatedScenes = preparedVisualScenes.map(
    ({ scene, resolvedMediaType, visualResult, motionPrompt }) => {
      const resolvedImageUrl =
        visualResult?.imageUrl ||
        scene?.visual?.imageUrl ||
        scene?.imageUrl ||
        null;
      const motionClipResult =
        resolvedMediaType === 'motion_image'
          ? motionBatchReport?.resultsBySceneNumber?.[scene.sceneNumber] || null
          : null;

      const hasValidMotionClip = Boolean(
        resolvedMediaType === 'motion_image' &&
          motionClipResult &&
          (motionClipResult.videoUrl || motionClipResult.filePath)
      );
      const finalMediaType = hasValidMotionClip
        ? 'motion_image'
        : 'static_image';

      const videoMeta = motionClipResult
        ? {
            ...(scene.video || {}),
            ...motionClipResult,
            includeNativeAudio: false,
            nativeAudio: false,
            mediaType: 'motion_image'
          }
        : null;

      return {
        ...scene,
        ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
        mediaType: finalMediaType,
        motionPrompt: finalMediaType === 'motion_image' ? motionPrompt : '',
        visual: {
          ...(masterPayload.visual || {}),
          ...(scene?.visual || {}),
          imageUrl: resolvedImageUrl,
          url: resolvedImageUrl,
          fileName: visualResult?.fileName || scene?.visual?.fileName || null,
          filePath: visualResult?.filePath || scene?.visual?.filePath || null,
          provider: resolvedImageModel,
          motionModel: resolvedMotionModel,
          jobId,
          aspectRatio,
          width,
          height,
          visualStyle,
          mediaMode: effectiveMediaModeKey,
          includeNativeAudio: false,
          nativeAudio: false,
          styleModifier: styleModifier || null,
          styleAnchor:
            styleAnchor || structuredScript?.styleGuide?.styleAnchor || null,
          negativeStyleGuard: negativeStyleGuard || null,
          avoidStyles: structuredScript?.styleGuide?.avoidStyles || null
        },
        ...(videoMeta ? { video: videoMeta } : {})
      };
    }
  );

  console.log(
    `✅ [Visuals] Todas las imágenes generadas con éxito aplicando el estilo y formato dinámico.`
  );

  return {
    ...masterPayload,
    aspectRatio,
    meta: {
      ...(masterPayload.meta || {}),
      jobId,
      preset: normalizedPreset,
      ...(presetVariant ? { presetVariant } : {}),
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey
    },
    videoConfig: {
      ...(masterPayload.videoConfig || {}),
      preset: normalizedPreset,
      ...(presetVariant ? { presetVariant } : {}),
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey
    },
    visual: {
      ...(masterPayload.visual || {}),
      provider: resolvedImageModel,
      motionModel: resolvedMotionModel,
      jobId,
      preset: normalizedPreset,
      ...(presetVariant ? { presetVariant } : {}),
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey,
      includeNativeAudio: false,
      nativeAudio: false,
      styleModifier: styleModifier || null,
      styleAnchor:
        structuredScript?.styleGuide?.styleAnchor || styleAnchor || null,
      avoidStyles: structuredScript?.styleGuide?.avoidStyles || null,
      motionClipsGenerated: motionBatchReport?.succeeded || 0,
      motionMockUsed: Boolean(motionBatchReport?.isMock),
      motionUsageSummary: motionBatchReport?.usageCostSummary || null
    },
    ...(masterPayload.llmDirective
      ? {
          llmDirective: {
            ...masterPayload.llmDirective,
            structuredScript: {
              ...structuredScript,
              scenes: updatedScenes
            }
          }
        }
      : {}),
    ...(masterPayload.structuredScript
      ? {
          structuredScript: {
            ...structuredScript,
            scenes: updatedScenes
          }
        }
      : {}),
    ...(Array.isArray(masterPayload.scenes)
      ? { scenes: updatedScenes }
      : {})
  };
}

module.exports = {
  resolveMaxMotionImagesPerVideo,
  generateSceneImage,
  generateAllScenesVisuals
};
