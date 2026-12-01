// services/visualService.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const {
  GLOBALS,
  PLAN_POLICIES,
  VISUAL_STYLES,
  resolveAiModelId
} = require('../config/globals');
const pipelineRegistry = require('../config/params/pipelineRegistry');
const { normalizeKey, retryWithBackoff } = require('../utils/sharedHelpers');
const { generateMotionBatch } = require('./motionService');
const { generateShortVideoClipsBatch } = require('./videoClipService');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const IMAGE_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'images');
const VIDEO_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'videos');

const DEFAULT_PLAN_POLICY = PLAN_POLICIES?.free_trial || {};
const DEFAULT_IMAGE_MODEL =
  GLOBALS?.AI_MODELS?.image?.defaultModelId ||
  process.env.GEMINI_IMAGE_MODEL ||
  'gemini-2.5-flash-image';
const DEFAULT_MOTION_MODEL =
  GLOBALS?.AI_MODELS?.motion?.defaultModelId ||
  process.env.GEMINI_MOTION_IMAGE_MODEL ||
  '';
const DEFAULT_VIDEO_CLIP_MODEL =
  GLOBALS?.AI_MODELS?.videoClip?.defaultModelId ||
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

const PRESETS_ALLOWING_IMAGE_TEXT = new Set(['mr_beast']);
const ALLOWED_ASPECT_RATIOS = new Set(
  Array.from(
    new Set([
      ...(DEFAULT_PLAN_POLICY.allowedAspectRatios || ['9:16']),
      ...Object.values(PLAN_POLICIES || {}).flatMap((p) => p.allowedAspectRatios || [])
    ])
  )
);

function isVideoClipModeKey(modeKey = '') {
  return modeKey === 'video_clip' || modeKey === 'short_video_clips';
}

function resolveMimeType(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function resolveMaxMotionImagesPerVideo(userPlan = 'free_trial', overrides = {}) {
  if (typeof pipelineRegistry?.resolveMaxMotionImagesPerVideo === 'function') {
    return pipelineRegistry.resolveMaxMotionImagesPerVideo(userPlan, overrides);
  }

  const planKey = normalizeKey(userPlan, {}, PLAN_POLICIES || {}, 'free_trial');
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
  const modeKey =
    typeof mediaModeConfig === 'string'
      ? mediaModeConfig
      : mediaModeConfig?.key || mediaModeConfig?.mode || DEFAULT_MEDIA_MODE;

  if (isVideoClipModeKey(modeKey) || explicitSceneMedia === 'video_clip') {
    return 'video_clip';
  }

  if (modeKey === 'static_only') {
    return 'static_image';
  }

  if (modeKey === 'motion_images_only') {
    return 'motion_image';
  }

  if (typeof pipelineRegistry?.resolveSceneMediaType === 'function') {
    return pipelineRegistry.resolveSceneMediaType(mediaModeConfig, sceneRole, explicitSceneMedia);
  }

  if (explicitSceneMedia === 'motion_image' || explicitSceneMedia === 'static_image') {
    if (
      explicitSceneMedia === 'motion_image' &&
      modeKey !== 'motion_images_only' &&
      modeKey !== 'hybrid_stills_motion' &&
      modeKey !== 'hybrid_full_mix'
    ) {
      return 'static_image';
    }
    return explicitSceneMedia;
  }

  const roleMap = mediaModeConfig?.sceneRoleMediaMap;
  if (roleMap && typeof roleMap === 'object') {
    return roleMap[sceneRole] || mediaModeConfig?.defaultSceneMedia || 'static_image';
  }
  return mediaModeConfig?.defaultSceneMedia || 'static_image';
}

function applyPlanMotionBudgetSafe(
  scenes = [],
  { userPlan = 'free_trial', mediaModeKey = DEFAULT_MEDIA_MODE, maxMotionByPlanOverrides = {} } = {}
) {
  if (typeof pipelineRegistry?.applyPlanMotionBudget === 'function') {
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

  const list = Array.isArray(scenes) ? scenes : [];
  if (mediaModeKey === 'static_only' || isVideoClipModeKey(mediaModeKey)) {
    return list.map((sc) => ({
      ...sc,
      mediaType: isVideoClipModeKey(mediaModeKey)
        ? 'video_clip'
        : sc.mediaType === 'motion_image'
          ? 'static_image'
          : sc.mediaType
    }));
  }

  const maxAllowed = resolveMaxMotionImagesPerVideo(userPlan, maxMotionByPlanOverrides);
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

function ensurePayloadResolvedParams(payload = {}) {
  const base = payload && typeof payload === 'object' ? { ...payload } : {};
  const resolvedParams =
    base.resolvedParams && typeof base.resolvedParams === 'object'
      ? base.resolvedParams
      : resolveParametersSafe(base);
  return { ...base, resolvedParams };
}

function normalizeAspectRatio(rawRatio, fallback = DEFAULT_ASPECT_RATIO) {
  const candidate = String(rawRatio || '').trim();
  if (ALLOWED_ASPECT_RATIOS.has(candidate)) {
    return candidate;
  }
  return ALLOWED_ASPECT_RATIOS.has(fallback) ? fallback : DEFAULT_ASPECT_RATIO;
}

function normalizePresetForVisual(rawPreset) {
  return normalizeKey(
    rawPreset,
    GLOBALS.PRESET_ALIASES || {},
    GLOBALS.BASE_PRESET_MODIFIERS || {},
    'default'
  );
}

function getStyleEntry(styleKey, resolvedStyle = null) {
  const styles = VISUAL_STYLES || GLOBALS.VISUAL_STYLES || {};
  const normalizedKey = String(styleKey || resolvedStyle?.key || DEFAULT_VISUAL_STYLE).trim();
  const fromGlobals = styles[normalizedKey] || styles[DEFAULT_VISUAL_STYLE] || {};
  return {
    ...(typeof resolvedStyle === 'object' && resolvedStyle ? resolvedStyle : {}),
    ...fromGlobals,
    key: fromGlobals.key || resolvedStyle?.key || normalizedKey
  };
}

function resolveJobId(masterPayload, scenes) {
  if (masterPayload?.meta?.jobId) {
    return masterPayload.meta.jobId;
  }
  const firstAudioFile = scenes.find((s) => s?.audio?.fileName)?.audio?.fileName;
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
    resolvedFormat = null,
    mediaType = 'static_image',
    compactRetry = false
  } = {}
) {
  const styleEntry = getStyleEntry(presetKey, resolvedStyle);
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

  const bibleSummary = String(structuredScript?.characterAndStyleBible || '').trim();
  const sceneCharSpec = String(scene?.characterSpec || '').trim();
  const sceneAction = String(
    scene?.visualPrompt || scene?.imagePrompt || ''
  ).trim();

  const fullBleedGuard =
    'full-bleed edge-to-edge artwork filling 100% of the canvas with zero white bars, zero letterbox margins, zero blank strips, and zero borders';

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
      ? styleEntry.allowTextInImage || PRESETS_ALLOWING_IMAGE_TEXT.has(normalizedPreset)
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
    'white bottom bar, white strip, white margin, letterbox, pillarbox, frame border, blank footer'
  ]
    .filter(Boolean)
    .join('; ');

  if (combinedAvoid) {
    parts.push(`Strictly avoid: ${combinedAvoid}`);
  }

  return parts.filter(Boolean).join('. ');
}

function buildMotionPromptFromScene(scene = {}, structuredScript = {}, options = {}) {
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
      .replace(/\b(?:the person's|their)\s+(?:diary|journal)\b/gi, 'a handwritten notebook')
      .replace(/\b(?:the person|they)\b/gi, 'a character in the scene')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const explicitMotion = sanitizeMotionSubjectText(String(scene?.motionPrompt || '').trim());
  if (explicitMotion) {
    return `${explicitMotion}. Silent motion clip only, no audio, no sound effects, no dialogue, no background music, no text overlays.`;
  }

  const baseAction = sanitizeMotionSubjectText(
    String(
      scene?.visualPrompt || scene?.imagePrompt || scene?.imageDescription || scene?.voiceoverText || ''
    ).trim()
  );
  const styleAnchor = sanitizeMotionSubjectText(
    String(options?.styleAnchor || structuredScript?.styleGuide?.styleAnchor || '').trim()
  );
  const negativeStyleGuard = String(options?.negativeStyleGuard || '').trim();
  const aspectRatio = options?.aspectRatio || '9:16';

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
  maxRetries = 3,
  retryDelayMs = 1500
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
      const promptToUse = attempt > 1 && fallbackPrompt ? fallbackPrompt : prompt;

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
          text: `Reference character & visual anchor: preserve the exact same person's facial identity, age, build, and visual style, while applying this scene's exact clothing, hair state, props, and full-bleed framing with zero white bars or borders:\n${promptToUse}`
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
      const imagePart = parts.find((part) => part.inlineData && part.inlineData.data);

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
      timeoutMs: 30000,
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

  const userPlan =
    resolvedParams?.meta?.userPlan || masterPayload?.meta?.userPlan || 'free_trial';
  const resolvedFormat = resolvedParams?.format || null;
  const resolvedVisualFormat = resolvedParams?.visualFormat || null;
  const resolvedStyle = resolvedVisualFormat?.style || null;
  const resolvedMediaMode = resolvedVisualFormat?.mediaMode || null;

  const rawAspectRatio =
    settings.aspectRatio ||
    resolvedFormat?.aspectRatio ||
    masterPayload?.videoConfig?.aspectRatio ||
    masterPayload?.aspectRatio ||
    masterPayload?.meta?.aspectRatio ||
    masterPayload?.userInputs?.aspectRatio ||
    masterPayload?.visualConfig?.aspectRatio ||
    masterPayload?.config?.aspectRatio ||
    DEFAULT_ASPECT_RATIO;

  const aspectRatio = normalizeAspectRatio(rawAspectRatio, DEFAULT_ASPECT_RATIO);

  const visualStyleKey =
    settings.visualStyle ||
    resolvedStyle?.key ||
    masterPayload?.visualStyle ||
    DEFAULT_VISUAL_STYLE;
  const styleEntry = getStyleEntry(visualStyleKey, resolvedStyle);
  const visualStyle = styleEntry.key;

  const width =
    Number(settings.width) ||
    Number(resolvedFormat?.width) ||
    (aspectRatio === '16:9' ? 1280 : aspectRatio === '1:1' ? 720 : 720);

  const height =
    Number(settings.height) ||
    Number(resolvedFormat?.height) ||
    (aspectRatio === '16:9' ? 720 : aspectRatio === '1:1' ? 720 : 1280);

  const resolution =
    settings.resolution ||
    resolvedFormat?.resolution ||
    masterPayload?.videoConfig?.resolution ||
    '720p';

  const styleAnchor =
    settings.styleAnchor ||
    styleEntry.styleAnchor ||
    styleEntry.promptAnchor ||
    '';

  const negativeStyleGuard =
    settings.negativeStyleGuard ||
    styleEntry.negativeStyleGuard ||
    '';

  const mediaMode =
    settings.mediaMode ||
    resolvedMediaMode?.key ||
    masterPayload?.videoConfig?.mediaMode ||
    masterPayload?.userInputs?.mediaMode ||
    masterPayload?.meta?.mediaMode ||
    DEFAULT_MEDIA_MODE;

  const effectiveMediaModeKey = mediaMode;
  const isShortVideoClipsMode =
    isVideoClipModeKey(effectiveMediaModeKey) ||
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

  const presetKey =
    resolvedParams?.preset?.key ||
    masterPayload?.videoConfig?.preset ||
    masterPayload?.userInputs?.preset ||
    masterPayload?.video?.preset ||
    'default';

  const normalizedPreset = normalizePresetForVisual(presetKey);
  const explicitOverride = extractModelString(
    masterPayload?.visualConfig?.modelId ||
    masterPayload?.visual?.modelId ||
    masterPayload?.userInputs?.imageModelId,
    ''
  );
  const fromResolvedParams = extractModelString(resolvedParams?.models?.image, '');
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
    masterPayload?.visualConfig?.motionModelId ||
    masterPayload?.visual?.motionModelId ||
    masterPayload?.userInputs?.motionImageModelId,
    ''
  );
  const fromResolvedMotionParams = extractModelString(resolvedParams?.models?.motion, '');
  const resolvedMotionModel = extractModelString(
    resolveAiModelId('motion', {
      explicitModelId: explicitMotionOverride || fromResolvedMotionParams || null,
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

    const clipBatch = await generateShortVideoClipsBatch({
      jobId,
      scenes: structuredScript.scenes,
      structuredScript,
      aspectRatio,
      resolution,
      styleAnchor,
      negativeStyleGuard,
      includeNativeAudio: false,
      concurrency: Number(process.env.VIDEO_CLIP_CONCURRENCY || 2),
      modelId: resolvedVideoClipModel,
      preset: normalizedPreset,
      userPlan
    });

    const updatedClipScenes = [];
    for (const scene of structuredScript.scenes) {
      const clipRes = clipBatch?.resultsBySceneNumber?.[scene.sceneNumber] || null;
      const hasValidClip = Boolean(clipRes && (clipRes.videoUrl || clipRes.filePath));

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
          presetKey: visualStyle || presetKey,
          resolvedStyle: styleEntry,
          resolvedFormat: { ...(resolvedFormat || {}), width, height, aspectRatio },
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
        aspectRatio,
        visualStyle,
        mediaMode: effectiveMediaModeKey
      },
      videoConfig: {
        ...(masterPayload.videoConfig || {}),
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
      ...(Array.isArray(masterPayload.scenes) ? { scenes: updatedClipScenes } : {})
    };
  }

  const normalizedInputScenes = structuredScript.scenes.map((sc) => ({
    ...sc,
    mediaType:
      effectiveMediaModeKey === 'motion_images_only'
        ? 'motion_image'
        : effectiveMediaModeKey === 'static_only'
          ? 'static_image'
          : sc.mediaType
  }));

  const budgetedScenes = applyPlanMotionBudgetSafe(normalizedInputScenes, {
    userPlan,
    mediaModeKey: effectiveMediaModeKey
  });

  console.log(
    `🚀 [Visuals] Generando ${budgetedScenes.length} imágenes con ${resolvedImageModel} (Aspect Ratio: ${aspectRatio} | Style: ${visualStyle} | MediaMode: ${effectiveMediaModeKey}) para Job: ${jobId}...`
  );

  const preparedVisualScenes = [];
  const motionQueue = [];
  let referenceAnchorImagePath = null;

  for (const scene of budgetedScenes) {
    const resolvedMediaType = resolveSceneMediaTypeSafe(
      resolvedMediaMode || { key: effectiveMediaModeKey },
      scene.role || 'body',
      scene.mediaType || null
    );

    const enhancedPrompt = buildSceneImagePrompt(scene, structuredScript, {
      styleModifier,
      styleAnchor,
      negativeStyleGuard,
      presetKey: visualStyle || presetKey,
      resolvedStyle: styleEntry,
      resolvedFormat: { ...(resolvedFormat || {}), width, height, aspectRatio },
      mediaType: resolvedMediaType,
      compactRetry: false
    });

    const compactFallbackPrompt = buildSceneImagePrompt(scene, structuredScript, {
      styleModifier,
      styleAnchor,
      negativeStyleGuard,
      presetKey: visualStyle || presetKey,
      resolvedStyle: styleEntry,
      resolvedFormat: { ...(resolvedFormat || {}), width, height, aspectRatio },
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
      referenceAnchorImagePath = path.join(IMAGE_OUTPUT_DIR, visualResult.fileName);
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

  const motionBatchReport =
    motionQueue.length > 0
      ? await generateMotionBatch({
        jobId,
        scenes: motionQueue,
        aspectRatio,
        includeNativeAudio: false,
        nativeAudio: false,
        concurrency: Number(process.env.MOTION_CONCURRENCY || 2),
        maxRetries: 1,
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
      const finalMediaType = hasValidMotionClip ? 'motion_image' : 'static_image';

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
          styleAnchor: styleAnchor || structuredScript?.styleGuide?.styleAnchor || null,
          negativeStyleGuard: negativeStyleGuard || null,
          avoidStyles: structuredScript?.styleGuide?.avoidStyles || null,
          motionClipsGenerated: motionBatchReport?.succeeded || 0,
          motionMockUsed: Boolean(motionBatchReport?.isMock),
          motionUsageSummary: motionBatchReport?.usageCostSummary || null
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
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey
    },
    videoConfig: {
      ...(masterPayload.videoConfig || {}),
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey
    },
    visual: {
      ...(masterPayload.visual || {}),
      provider: resolvedImageModel,
      motionModel: resolvedMotionModel,
      jobId,
      aspectRatio,
      visualStyle,
      mediaMode: effectiveMediaModeKey,
      includeNativeAudio: false,
      nativeAudio: false,
      styleModifier: styleModifier || null,
      styleAnchor: structuredScript?.styleGuide?.styleAnchor || styleAnchor || null,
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
    ...(Array.isArray(masterPayload.scenes) ? { scenes: updatedScenes } : {})
  };
}

module.exports = {
  resolveMaxMotionImagesPerVideo,
  generateSceneImage,
  generateAllScenesVisuals
};
