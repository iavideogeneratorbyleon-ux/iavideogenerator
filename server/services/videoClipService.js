// services/videoClipService.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { GoogleGenAI } = require('@google/genai');
const {
  AI_MODELS,
  VIDEO_CLIP_DEFAULTS: GLOBAL_VIDEO_CLIP_DEFAULTS,
  resolveAiModelId
} = require('../config/globals');
const {
  clampNumber,
  getAspectDimensions,
  retryWithBackoff
} = require('../utils/sharedHelpers');

const execFileAsync = promisify(execFile);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const VIDEO_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'videos');
const IMAGE_OUTPUT_DIR = path.join(__dirname, '..', 'public', 'images');
const MOCK_VIDEO_DIR = path.join(__dirname, '..', 'public', 'mock-videos');

[VIDEO_OUTPUT_DIR, IMAGE_OUTPUT_DIR, MOCK_VIDEO_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const VIDEO_CLIP_DEFAULTS = {
  defaultDurationSeconds: 6,
  minDurationSeconds: 4,
  maxDurationSeconds: 10,
  defaultFps: 30,
  defaultConcurrency: 2,
  maxRetries: 2,
  baseDelayMs: 1500,
  timeoutMs: 60000,
  includeNativeAudio: false,
  estimatedCostPer1MOutputTokensUsd: 5,
  silentSuffix:
    'Silent visual motion clip only, no audio, no sound effects, no dialogue, no music.',
  strictSilentDirective:
    'Strictly silent visual output with no audio track, no sound effects, no background music, no spoken voice, and no text overlays',
  ...(GLOBAL_VIDEO_CLIP_DEFAULTS || {})
};

const DEFAULT_CLIP_MODEL =
  AI_MODELS?.videoClip?.defaultModelId ||
  AI_MODELS?.video?.defaultModelId ||
  process.env.GEMINI_VIDEO_CLIP_MODEL ||
  AI_MODELS?.motion?.defaultModelId ||
  process.env.GEMINI_MOTION_IMAGE_MODEL ||
  'gemini-omni-1.2-flash';

function isMockVideoClipEnabled() {
  const mockMotion =
    String(process.env.USE_MOCK_MOTION || '')
      .trim()
      .toLowerCase() === 'true';
  const mockClips =
    String(process.env.USE_MOCK_VIDEO_CLIPS || '')
      .trim()
      .toLowerCase() === 'true';
  return mockMotion || mockClips;
}

function extractClipModelString(candidate, fallback = DEFAULT_CLIP_MODEL) {
  if (typeof candidate === 'string' && candidate.trim()) {
    return candidate.trim().replace(/^models\//, '');
  }
  if (candidate && typeof candidate === 'object') {
    const nested =
      candidate.defaultModelId ||
      candidate.modelId ||
      candidate.model ||
      candidate.fallbackModelId ||
      candidate.id ||
      candidate.name;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim().replace(/^models\//, '');
    }
  }
  return fallback;
}

function resolveClipModelId({ explicitModelId, preset, userPlan } = {}) {
  const fromGlobals =
    resolveAiModelId('videoClip', { explicitModelId, preset, userPlan }) ||
    resolveAiModelId('video', { explicitModelId, preset, userPlan }) ||
    resolveAiModelId('motion', { explicitModelId, preset, userPlan });

  return extractClipModelString(
    explicitModelId || fromGlobals,
    DEFAULT_CLIP_MODEL
  );
}

function boundClipDuration(rawSeconds) {
  return clampNumber(
    Math.round(Number(rawSeconds)),
    VIDEO_CLIP_DEFAULTS.minDurationSeconds,
    VIDEO_CLIP_DEFAULTS.maxDurationSeconds,
    0
  );
}

function estimateSceneDurationSeconds(
  scene = {},
  fallbackSeconds = VIDEO_CLIP_DEFAULTS.defaultDurationSeconds
) {
  if (
    Number.isFinite(Number(scene?.audio?.durationSeconds)) &&
    Number(scene.audio.durationSeconds) > 0
  ) {
    return boundClipDuration(scene.audio.durationSeconds);
  }

  const segments = Array.isArray(scene?.audio?.subtitleSegments)
    ? scene.audio.subtitleSegments
    : [];
  const lastSegEnd =
    segments.length > 0 ? Number(segments[segments.length - 1]?.end) : NaN;
  if (Number.isFinite(lastSegEnd) && lastSegEnd > 0) {
    return boundClipDuration(lastSegEnd);
  }

  const words = Array.isArray(scene?.audio?.words) ? scene.audio.words : [];
  const lastWordEnd =
    words.length > 0 ? Number(words[words.length - 1]?.end) : NaN;
  if (Number.isFinite(lastWordEnd) && lastWordEnd > 0) {
    return boundClipDuration(lastWordEnd);
  }

  if (
    Number.isFinite(Number(scene?.durationSeconds)) &&
    Number(scene.durationSeconds) > 0
  ) {
    return boundClipDuration(scene.durationSeconds);
  }

  return boundClipDuration(
    Number(fallbackSeconds) || VIDEO_CLIP_DEFAULTS.defaultDurationSeconds
  );
}

function buildShortVideoClipPrompt(
  scene = {},
  structuredScript = {},
  options = {}
) {
  const explicitClipPrompt = String(
    scene?.videoClipPrompt || scene?.motionPrompt || ''
  ).trim();
  if (explicitClipPrompt) {
    return `${explicitClipPrompt}. ${VIDEO_CLIP_DEFAULTS.silentSuffix}`;
  }

  const baseAction = String(
    scene?.visualPrompt ||
      scene?.imagePrompt ||
      scene?.description ||
      scene?.voiceoverText ||
      ''
  ).trim();
  const styleAnchor = String(
    options?.styleAnchor || structuredScript?.styleGuide?.styleAnchor || ''
  ).trim();
  const negativeGuard = String(
    options?.negativeStyleGuard ||
      structuredScript?.styleGuide?.avoidStyles ||
      ''
  ).trim();
  const aspectRatio = options?.aspectRatio || '9:16';
  const durationSec =
    options?.durationSeconds || VIDEO_CLIP_DEFAULTS.defaultDurationSeconds;

  return [
    `Create a silent short video clip (${aspectRatio}, ~${durationSec}s) showing smooth camera motion and natural subject movement`,
    baseAction
      ? `Action and setting: ${baseAction}`
      : 'Atmospheric scene with natural subject and camera motion',
    styleAnchor ? `Visual style: ${styleAnchor}` : '',
    VIDEO_CLIP_DEFAULTS.strictSilentDirective,
    negativeGuard ? `Avoid: ${negativeGuard}` : ''
  ]
    .filter(Boolean)
    .join('. ');
}

function extractVideoPayloadFromResponse(response) {
  const candidates = Array.isArray(response?.candidates)
    ? response.candidates
    : [];
  for (const cand of candidates) {
    const parts = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    for (const part of parts) {
      if (
        part?.inlineData?.data &&
        String(part.inlineData.mimeType || '').startsWith('video/')
      ) {
        return {
          buffer: Buffer.from(part.inlineData.data, 'base64'),
          mimeType: part.inlineData.mimeType || 'video/mp4'
        };
      }
      if (part?.fileData?.fileUri) {
        return {
          fileUri: part.fileData.fileUri,
          mimeType: part.fileData.mimeType || 'video/mp4'
        };
      }
    }
  }
  return null;
}

function resolveExistingSceneImage(scene = {}, jobId = '', sceneNumber = 1) {
  const explicitPath = scene?.visual?.filePath || scene?.filePath;
  if (explicitPath && fs.existsSync(explicitPath)) {
    return explicitPath;
  }

  if (jobId) {
    for (const ext of ['.jpg', '.png', '.webp']) {
      const candidate = path.join(
        IMAGE_OUTPUT_DIR,
        `${jobId}_scene_${sceneNumber}${ext}`
      );
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function findDedicatedMockClips() {
  const candidateDirs = [
    process.env.MOCK_MOTION_SOURCE_DIR,
    MOCK_VIDEO_DIR
  ].filter(Boolean);

  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.mp4'))
      .map((f) => path.join(dir, f));
    if (files.length > 0) return files;
  }
  return [];
}

async function generateMockShortVideoClip({
  jobId,
  scene,
  sceneNumber,
  aspectRatio = '9:16',
  resolution = '720p',
  durationSeconds = VIDEO_CLIP_DEFAULTS.defaultDurationSeconds,
  clipPrompt = ''
}) {
  const fileName = `${jobId}_scene_${sceneNumber}_clip.mp4`;
  const filePath = path.join(VIDEO_OUTPUT_DIR, fileName);
  const existingImg = resolveExistingSceneImage(scene, jobId, sceneNumber);

  if (existingImg) {
    const { width: w, height: h } = getAspectDimensions(
      aspectRatio,
      resolution
    );
    const fps = VIDEO_CLIP_DEFAULTS.defaultFps;
    const totalFrames = Math.max(fps, Math.round(durationSeconds * fps));

    const motionExpr =
      sceneNumber % 2 === 1
        ? `zoom='min(zoom+0.0009,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${w}x${h}:fps=${fps}`
        : `zoom='1.10-0.0007*on':x='(iw-iw/zoom)*(on/${totalFrames})':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${w}x${h}:fps=${fps}`;

    await execFileAsync('ffmpeg', [
      '-y',
      '-loop',
      '1',
      '-i',
      existingImg,
      '-an',
      '-vf',
      `${motionExpr},format=yuv420p`,
      '-t',
      String(durationSeconds),
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      filePath
    ]);

    console.log(
      `   🧪 [MOCK VideoClip] Escena ${sceneNumber} animada desde imagen existente (${path.basename(existingImg)}) -> ${fileName} ($0.00)`
    );

    return {
      fileName,
      filePath,
      clipUrl: `/videos/${fileName}`,
      videoUrl: `/videos/${fileName}`,
      provider: 'mock-ffmpeg-videoclip',
      model: 'mock-ffmpeg-videoclip',
      aspectRatio,
      resolution,
      durationSeconds,
      includeNativeAudio: false,
      nativeAudio: false,
      clipPromptUsed: clipPrompt,
      attempt: 1,
      isMock: true,
      mediaType: 'video_clip',
      usageCost: {
        tokens: { inputText: 0, outputVideo: 0, total: 0 },
        costUsd: { total: 0 }
      }
    };
  }

  const mockPool = findDedicatedMockClips();
  if (!mockPool.length) {
    throw new Error(
      `Modo mock activo pero no hay imagen en ${IMAGE_OUTPUT_DIR} para ${jobId}_scene_${sceneNumber} ni muestras en ${MOCK_VIDEO_DIR}.`
    );
  }

  const idx = (Math.max(1, Number(sceneNumber) || 1) - 1) % mockPool.length;
  const sourceClip = mockPool[idx];
  fs.copyFileSync(sourceClip, filePath);

  console.log(
    `   🧪 [MOCK VideoClip] Escena ${sceneNumber} usando clip dedicado (${path.basename(sourceClip)}) -> ${fileName} ($0.00)`
  );

  return {
    fileName,
    filePath,
    clipUrl: `/videos/${fileName}`,
    videoUrl: `/videos/${fileName}`,
    provider: 'mock-videoclip-cache',
    model: 'mock-videoclip-cache',
    aspectRatio,
    resolution,
    durationSeconds,
    includeNativeAudio: false,
    nativeAudio: false,
    clipPromptUsed: clipPrompt,
    attempt: 1,
    isMock: true,
    mediaType: 'video_clip',
    usageCost: {
      tokens: { inputText: 0, outputVideo: 0, total: 0 },
      costUsd: { total: 0 }
    }
  };
}

async function generateSingleShortVideoClip({
  jobId,
  scene,
  structuredScript = {},
  aspectRatio = '9:16',
  resolution = '720p',
  styleAnchor = '',
  negativeStyleGuard = '',
  includeNativeAudio = VIDEO_CLIP_DEFAULTS.includeNativeAudio,
  modelId = null,
  preset = 'default',
  userPlan = 'free_trial',
  maxRetries = VIDEO_CLIP_DEFAULTS.maxRetries
}) {
  const sceneNumber = scene?.sceneNumber ?? 1;
  const resolvedModel = resolveClipModelId({
    explicitModelId: modelId,
    preset,
    userPlan
  });
  const durationSeconds = estimateSceneDurationSeconds(
    scene,
    VIDEO_CLIP_DEFAULTS.defaultDurationSeconds
  );
  const silentAudio = false;
  const clipPrompt = buildShortVideoClipPrompt(scene, structuredScript, {
    aspectRatio,
    durationSeconds,
    styleAnchor,
    negativeStyleGuard
  });

  if (isMockVideoClipEnabled()) {
    return generateMockShortVideoClip({
      jobId,
      scene,
      sceneNumber,
      aspectRatio,
      resolution,
      durationSeconds,
      clipPrompt
    });
  }

  const { result } = await retryWithBackoff(
    async ({ attempt }) => {
      console.log(
        `   🎬 [${resolvedModel}] Generando short video clip SIN audio escena ${sceneNumber} (${aspectRatio}, ${durationSeconds}s)...`
      );

      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: [{ text: clipPrompt }],
        config: {
          responseModalities: ['VIDEO']
        }
      });

      const extracted = extractVideoPayloadFromResponse(response);
      if (!extracted) {
        throw new Error(
          `El modelo ${resolvedModel} no devolvió video para la escena ${sceneNumber}`
        );
      }

      const fileName = `${jobId}_scene_${sceneNumber}_clip.mp4`;
      const filePath = path.join(VIDEO_OUTPUT_DIR, fileName);

      if (extracted.buffer instanceof Buffer) {
        fs.writeFileSync(filePath, extracted.buffer);
      } else if (
        extracted.fileUri &&
        typeof ai.files?.download === 'function'
      ) {
        await ai.files.download({
          file: extracted.fileUri,
          downloadPath: filePath
        });
      } else {
        throw new Error(
          `El modelo ${resolvedModel} devolvió una referencia de archivo no descargable (${extracted.fileUri || 'sin uri'}) para la escena ${sceneNumber}`
        );
      }

      const usageMeta = response?.usageMetadata || {};
      const inputTokens = Number(
        usageMeta.promptTokenCount || usageMeta.inputTokens || 0
      );
      const outputTokens = Number(
        usageMeta.candidatesTokenCount || usageMeta.outputVideoTokens || 0
      );
      const totalTokens = Number(
        usageMeta.totalTokenCount || inputTokens + outputTokens || 0
      );
      const estimatedCostUsd = Number(
        (
          (outputTokens / 1_000_000) *
          VIDEO_CLIP_DEFAULTS.estimatedCostPer1MOutputTokensUsd
        ).toFixed(6)
      );

      return {
        fileName,
        filePath,
        clipUrl: `/videos/${fileName}`,
        videoUrl: `/videos/${fileName}`,
        provider: resolvedModel,
        model: resolvedModel,
        aspectRatio,
        resolution,
        durationSeconds,
        includeNativeAudio: silentAudio,
        nativeAudio: silentAudio,
        clipPromptUsed: clipPrompt,
        attempt,
        isMock: false,
        mediaType: 'video_clip',
        usageCost: {
          tokens: {
            inputText: inputTokens,
            outputVideo: outputTokens,
            total: totalTokens
          },
          costUsd: {
            total: estimatedCostUsd
          }
        }
      };
    },
    {
      maxRetries,
      baseDelayMs: VIDEO_CLIP_DEFAULTS.baseDelayMs,
      timeoutMs: VIDEO_CLIP_DEFAULTS.timeoutMs,
      label: `short_video_clip_scene_${sceneNumber}`
    }
  );

  return result;
}

async function generateShortVideoClipsBatch({
  jobId,
  scenes = [],
  structuredScript = {},
  aspectRatio = '9:16',
  resolution = '720p',
  styleAnchor = '',
  negativeStyleGuard = '',
  includeNativeAudio = VIDEO_CLIP_DEFAULTS.includeNativeAudio,
  concurrency = VIDEO_CLIP_DEFAULTS.defaultConcurrency,
  modelId = null,
  preset = 'default',
  userPlan = 'free_trial'
}) {
  const list = Array.isArray(scenes) ? scenes : [];
  const resultsBySceneNumber = {};
  let succeeded = 0;
  let failed = 0;
  let totalTokens = 0;
  let totalCostUsd = 0;

  const workerCount = Math.max(
    1,
    Math.min(
      Number(concurrency) || VIDEO_CLIP_DEFAULTS.defaultConcurrency,
      list.length || 1
    )
  );
  let cursor = 0;

  async function worker() {
    while (cursor < list.length) {
      const idx = cursor++;
      const scene = list[idx];
      const scNum = scene?.sceneNumber ?? idx + 1;
      try {
        const clipRes = await generateSingleShortVideoClip({
          jobId,
          scene,
          structuredScript,
          aspectRatio,
          resolution,
          styleAnchor,
          negativeStyleGuard,
          includeNativeAudio: false,
          modelId,
          preset,
          userPlan
        });
        resultsBySceneNumber[scNum] = clipRes;
        succeeded += 1;
        totalTokens += Number(clipRes?.usageCost?.tokens?.total || 0);
        totalCostUsd += Number(clipRes?.usageCost?.costUsd?.total || 0);
      } catch (err) {
        failed += 1;
        console.warn(
          `   ⚠️ [short_video_clips] Falló clip en escena ${scNum}: ${err.message}`
        );
        resultsBySceneNumber[scNum] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    succeeded,
    failed,
    resultsBySceneNumber,
    usageCostSummary: {
      tokens: {
        total: totalTokens
      },
      costUsd: {
        total: Number(totalCostUsd.toFixed(6))
      }
    }
  };
}

module.exports = {
  DEFAULT_CLIP_MODEL,
  resolveClipModelId,
  estimateSceneDurationSeconds,
  buildShortVideoClipPrompt,
  generateSingleShortVideoClip,
  generateShortVideoClipsBatch,
  isMockVideoClipEnabled
};
