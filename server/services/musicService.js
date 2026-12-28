// server/services/musicService.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const {
  MUSIC_DEFAULTS: GLOBAL_MUSIC,
  AUDIO_MIX_DEFAULTS: GLOBAL_AUDIO_MIX,
  PLAN_POLICIES,
  PRESETS,
  resolvePresetKey
} = require('../config/globals');
const { buildJobSettings } = require('../config/params/buildJobSettings');
const {
  MUSIC_CATALOG,
  selectTrackForUserAndPreset,
  getFallbackTrack,
  getAvailableMusicFile,
  recommendStudioLiteTrack,
  musicSelectionError
} = require('../utils/musicCatalog');
const {
  clampNumber,
  normalizeKey,
  resolvePlanPolicy
} = require('../utils/sharedHelpers');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MUSIC_LIBRARY_DIR = path.join(PUBLIC_DIR, 'music');
const VIDEO_OUTPUT_DIR = path.join(PUBLIC_DIR, 'videos');

[MUSIC_LIBRARY_DIR, VIDEO_OUTPUT_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const SAFE_GLOBAL_MUSIC =
  GLOBAL_MUSIC && typeof GLOBAL_MUSIC === 'object' ? GLOBAL_MUSIC : {};
const SAFE_GLOBAL_AUDIO_MIX =
  GLOBAL_AUDIO_MIX && typeof GLOBAL_AUDIO_MIX === 'object'
    ? GLOBAL_AUDIO_MIX
    : {};

const MUSIC_DEFAULTS = {
  defaultUserId: SAFE_GLOBAL_MUSIC.defaultUserId || 'anonymous',
  defaultPlanKey: SAFE_GLOBAL_MUSIC.defaultPlanKey || 'free_trial',
  defaultPresetKey: SAFE_GLOBAL_MUSIC.defaultPreset || 'default',
  minVolume: SAFE_GLOBAL_MUSIC.minVolume ?? 0.05,
  maxVolume: SAFE_GLOBAL_MUSIC.maxVolume ?? 0.6,
  defaultVolume: SAFE_GLOBAL_MUSIC.baseVolume,
  defaultFadeInSeconds:
    SAFE_GLOBAL_MUSIC.defaultFadeInSeconds ??
    SAFE_GLOBAL_AUDIO_MIX.fadeInSeconds ??
    1.0,
  defaultFadeOutSeconds:
    SAFE_GLOBAL_MUSIC.defaultFadeOutSeconds ??
    SAFE_GLOBAL_AUDIO_MIX.fadeOutSeconds ??
    2.0,
  duckingEnabled:
    SAFE_GLOBAL_MUSIC.duckingEnabled ??
    SAFE_GLOBAL_AUDIO_MIX.duckingEnabled ??
    true,
  audioBitrate: SAFE_GLOBAL_MUSIC.audioBitrate || '192k',
  audioCodec: SAFE_GLOBAL_MUSIC.audioCodec || 'aac',
  defaultDurationSeconds: SAFE_GLOBAL_MUSIC.defaultDurationSeconds ?? 10,
  volumePrecision: SAFE_GLOBAL_MUSIC.volumePrecision ?? 2,
  fadePrecision: SAFE_GLOBAL_MUSIC.fadePrecision ?? 2,
  fadeOutBounds: {
    min: SAFE_GLOBAL_MUSIC.fadeOutBounds?.min ?? 0.5,
    max: SAFE_GLOBAL_MUSIC.fadeOutBounds?.max ?? 4.0,
    maxRatio: SAFE_GLOBAL_MUSIC.fadeOutBounds?.maxRatio ?? 0.28,
    overrideMin: SAFE_GLOBAL_MUSIC.fadeOutBounds?.overrideMin ?? 0.6,
    overrideMax: SAFE_GLOBAL_MUSIC.fadeOutBounds?.overrideMax ?? 5
  },
  fadeInBounds: {
    min: SAFE_GLOBAL_MUSIC.fadeInBounds?.min ?? 0.3,
    max: SAFE_GLOBAL_MUSIC.fadeInBounds?.max ?? 1.2,
    maxRatio: SAFE_GLOBAL_MUSIC.fadeInBounds?.maxRatio ?? 0.1,
    overrideMin: SAFE_GLOBAL_MUSIC.fadeInBounds?.overrideMin ?? 0.2,
    overrideMax: SAFE_GLOBAL_MUSIC.fadeInBounds?.overrideMax ?? 2.0
  },
  sidechain: {
    threshold: SAFE_GLOBAL_MUSIC.sidechain?.threshold ?? 0.02,
    ratio: SAFE_GLOBAL_MUSIC.sidechain?.ratio ?? 5,
    attack: SAFE_GLOBAL_MUSIC.sidechain?.attack ?? 45,
    release: SAFE_GLOBAL_MUSIC.sidechain?.release ?? 450,
    dropoutTransition: SAFE_GLOBAL_MUSIC.sidechain?.dropoutTransition ?? 2
  }
};

const KNOWN_PRESET_KEYS = Array.from(
  new Set([
    MUSIC_DEFAULTS.defaultPresetKey,
    ...Object.keys(PRESETS || {})
  ])
);

function ensurePayloadResolvedParams(payload = {}) {
  const base = payload && typeof payload === 'object' ? { ...payload } : {};
  const resolvedParams =
    base.resolvedParams && typeof base.resolvedParams === 'object'
      ? base.resolvedParams
      : buildJobSettings(base);
  return { ...base, resolvedParams };
}

function findFirstMp3Recursively(dirPath) {
  if (!fs.existsSync(dirPath)) return null;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.mp3')) {
      return fullPath;
    }
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const nested = findFirstMp3Recursively(path.join(dirPath, entry.name));
      if (nested) return nested;
    }
  }

  return null;
}

function getMediaDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      resolve(
        Number(metadata?.format?.duration) ||
          MUSIC_DEFAULTS.defaultDurationSeconds
      );
    });
  });
}

function resolveMusicConfig(masterPayload = {}) {
  const defaultPlanKey = MUSIC_DEFAULTS.defaultPlanKey;
  const defaultPresetKey = MUSIC_DEFAULTS.defaultPresetKey;

  const settings =
    masterPayload?.settings && typeof masterPayload.settings === 'object'
      ? masterPayload.settings
      : {};
  const settingsMusic =
    settings.music && typeof settings.music === 'object' ? settings.music : {};
  const resolvedParams = masterPayload?.resolvedParams || {};
  const resolvedAudioMix = resolvedParams?.voiceAndScript?.audioMix || {};
  const studioLite = masterPayload?.canonicalContext?.product === 'studio_lite';

  const rawPlan =
    (studioLite ? masterPayload.canonicalContext.plan : null) ||
    resolvedParams?.planKey ||
    resolvedParams?.meta?.userPlan ||
    masterPayload?.meta?.userPlan ||
    masterPayload?.orchestration?.planApplied ||
    defaultPlanKey;
  const planPolicies = PLAN_POLICIES || {};
  const userPlan = normalizeKey(rawPlan, {}, planPolicies, defaultPlanKey);
  const planPolicy =
    typeof resolvePlanPolicy === 'function'
      ? resolvePlanPolicy(userPlan)
      : planPolicies[userPlan] || planPolicies[defaultPlanKey] || {};
  const isFreePlan = userPlan === defaultPlanKey;
  const allowsCustomMusic = Boolean(
    resolvedParams?.meta?.allowsCustomOverrides ??
      planPolicy.allowCustomOverrides
  );

  const userId =
    masterPayload?.userId ||
    masterPayload?.meta?.userId ||
    masterPayload?.user?.id ||
    MUSIC_DEFAULTS.defaultUserId;

  const musicConfig = {
    ...(masterPayload?.musicConfig || masterPayload?.music || {}),
    ...(typeof settingsMusic.enabled === 'boolean'
      ? { enabled: settingsMusic.enabled }
      : {}),
    ...(settingsMusic.trackKey ? { track: settingsMusic.trackKey } : {}),
    ...(typeof settingsMusic.duckingEnabled === 'boolean'
      ? { ducking: settingsMusic.duckingEnabled }
      : {}),
    ...(typeof settingsMusic.volume === 'number'
      ? { volume: settingsMusic.volume }
      : {})
  };

  const enabled =
    typeof settingsMusic.enabled === 'boolean'
      ? settingsMusic.enabled
      : typeof musicConfig.enabled === 'boolean'
        ? musicConfig.enabled
        : true;

  const rawPreset =
    (studioLite ? masterPayload.canonicalContext.preset : null) ||
    resolvedParams?.preset?.key ||
    masterPayload?.meta?.preset ||
    masterPayload?.userInputs?.preset ||
    masterPayload?.video?.preset ||
    masterPayload?.videoConfig?.preset ||
    defaultPresetKey;

  const normalizedPreset = resolvePresetKey(rawPreset || defaultPresetKey);
  const preset = PRESETS?.[normalizedPreset]
    ? normalizedPreset
    : KNOWN_PRESET_KEYS.includes(normalizedPreset)
      ? normalizedPreset
      : defaultPresetKey;

  const tone = String(
    resolvedParams?.voiceAndScript?.script?.tone ||
      masterPayload?.userInputs?.tone ||
      ''
  );
  const mood = String(
    musicConfig.mood ||
      masterPayload?.musicDirection?.mood ||
      masterPayload?.script?.musicDirection?.mood ||
      ''
  );
  const deferredTrack =
    masterPayload?.music?.deferredUntilRender &&
    masterPayload?.music?.preset === preset &&
    masterPayload?.music?.userId === userId
      ? masterPayload.music.trackKey
      : null;

  const explicitTrack =
    settingsMusic.trackKey ||
    musicConfig.track ||
    masterPayload?.musicDirection?.recommendedTrackKey ||
    deferredTrack ||
    null;

  let selection = { item: null, selectionMode: 'none', cycleReset: false };
  if (enabled) {
    if (studioLite) {
      const track = settingsMusic.trackKey || deferredTrack;
      selection = {
        item: track ? MUSIC_CATALOG[track] : recommendStudioLiteTrack(preset, {
          mood, tone, script: masterPayload.llmDirective?.structuredScript
        }),
        selectionMode: settingsMusic.mode === 'track' ? 'explicit_track' : 'contextual_recommendation',
        cycleReset: false
      };
    } else {
      selection = selectTrackForUserAndPreset({ userId, preset, explicitTrack, mood, tone });
    }
  }

  const catalogItem = selection.item || (studioLite || !enabled ? null : getFallbackTrack());

  const customMusicUrl =
    !studioLite &&
    !isFreePlan &&
    allowsCustomMusic &&
    typeof musicConfig.customMusicUrl === 'string'
      ? musicConfig.customMusicUrl.trim()
      : null;

  const defaultVolumeCandidate =
    typeof resolvedAudioMix.baseMusicVolume === 'number'
      ? resolvedAudioMix.baseMusicVolume
      : (catalogItem?.defaultVolume ?? MUSIC_DEFAULTS.defaultVolume);

  const baseVolume =
    typeof musicConfig.volume === 'number'
      ? clampNumber(
          musicConfig.volume,
          MUSIC_DEFAULTS.minVolume,
          MUSIC_DEFAULTS.maxVolume,
          MUSIC_DEFAULTS.volumePrecision
        )
      : clampNumber(
          defaultVolumeCandidate,
          MUSIC_DEFAULTS.minVolume,
          MUSIC_DEFAULTS.maxVolume,
          MUSIC_DEFAULTS.volumePrecision
        );

  const duckingEnabled =
    typeof settingsMusic.duckingEnabled === 'boolean'
      ? settingsMusic.duckingEnabled
      : typeof musicConfig.ducking === 'boolean'
        ? musicConfig.ducking
        : typeof resolvedAudioMix.duckingEnabled === 'boolean'
          ? resolvedAudioMix.duckingEnabled
          : MUSIC_DEFAULTS.duckingEnabled;

  const fadeOutSeconds =
    typeof musicConfig.fadeOutSeconds === 'number'
      ? clampNumber(
          musicConfig.fadeOutSeconds,
          MUSIC_DEFAULTS.fadeOutBounds.overrideMin,
          MUSIC_DEFAULTS.fadeOutBounds.overrideMax,
          MUSIC_DEFAULTS.fadePrecision
        )
      : typeof resolvedAudioMix.fadeOutSeconds === 'number'
        ? clampNumber(
            resolvedAudioMix.fadeOutSeconds,
            MUSIC_DEFAULTS.fadeOutBounds.overrideMin,
            MUSIC_DEFAULTS.fadeOutBounds.overrideMax,
            MUSIC_DEFAULTS.fadePrecision
          )
        : MUSIC_DEFAULTS.defaultFadeOutSeconds;

  const fadeInSeconds =
    typeof musicConfig.fadeInSeconds === 'number'
      ? clampNumber(
          musicConfig.fadeInSeconds,
          MUSIC_DEFAULTS.fadeInBounds.overrideMin,
          MUSIC_DEFAULTS.fadeInBounds.overrideMax,
          MUSIC_DEFAULTS.fadePrecision
        )
      : typeof resolvedAudioMix.fadeInSeconds === 'number'
        ? clampNumber(
            resolvedAudioMix.fadeInSeconds,
            MUSIC_DEFAULTS.fadeInBounds.overrideMin,
            MUSIC_DEFAULTS.fadeInBounds.overrideMax,
            MUSIC_DEFAULTS.fadePrecision
          )
        : MUSIC_DEFAULTS.defaultFadeInSeconds;

  return {
    userId,
    preset,
    userPlan,
    isFreePlan,
    enabled,
    studioLite,
    trackKey: catalogItem?.key ?? null,
    trackLabel: catalogItem?.label ?? null,
    catalogFileName: catalogItem?.fileName ?? null,
    selectionMode: selection.selectionMode,
    cycleReset: selection.cycleReset,
    customMusicUrl,
    baseVolume,
    duckingEnabled,
    fadeInSeconds,
    fadeOutSeconds
  };
}

function resolveMusicFilePath(resolvedConfig) {
  if (resolvedConfig.studioLite) {
    const file = getAvailableMusicFile(MUSIC_CATALOG[resolvedConfig.trackKey]);
    return file ? { path: file, fileName: resolvedConfig.catalogFileName, source: 'catalog' } : null;
  }
  const defaultPresetKey = MUSIC_DEFAULTS.defaultPresetKey;

  if (resolvedConfig.customMusicUrl) {
    const customPath = path.join(
      PUBLIC_DIR,
      resolvedConfig.customMusicUrl.replace(/^\/+/, '')
    );
    if (fs.existsSync(customPath)) {
      return {
        path: customPath,
        fileName: path.basename(customPath),
        source: 'custom_upload'
      };
    }
  }

  const relFileName = String(resolvedConfig.catalogFileName || '').replace(
    /^\/+/,
    ''
  );
  const catalogPath = path.join(MUSIC_LIBRARY_DIR, relFileName);
  if (fs.existsSync(catalogPath)) {
    return {
      path: catalogPath,
      fileName: relFileName,
      source: 'catalog'
    };
  }

  const presetFolder = path.join(MUSIC_LIBRARY_DIR, resolvedConfig.preset);
  const presetMp3 = findFirstMp3Recursively(presetFolder);
  if (presetMp3) {
    return {
      path: presetMp3,
      fileName: path.relative(MUSIC_LIBRARY_DIR, presetMp3),
      source: 'preset_folder_fallback'
    };
  }

  const defaultFolder = path.join(MUSIC_LIBRARY_DIR, defaultPresetKey);
  const defaultMp3 = findFirstMp3Recursively(defaultFolder);
  if (defaultMp3) {
    return {
      path: defaultMp3,
      fileName: path.relative(MUSIC_LIBRARY_DIR, defaultMp3),
      source: 'default_folder_fallback'
    };
  }

  const flatLegacyPath = path.join(
    MUSIC_LIBRARY_DIR,
    path.basename(relFileName)
  );
  if (flatLegacyPath !== catalogPath && fs.existsSync(flatLegacyPath)) {
    return {
      path: flatLegacyPath,
      fileName: path.basename(flatLegacyPath),
      source: 'catalog_legacy'
    };
  }

  const anyMp3 = findFirstMp3Recursively(MUSIC_LIBRARY_DIR);
  if (anyMp3) {
    return {
      path: anyMp3,
      fileName: path.relative(MUSIC_LIBRARY_DIR, anyMp3),
      source: 'catalog_fallback'
    };
  }

  return null;
}

function mixBackgroundMusicWithVideo({
  inputVideoPath,
  musicFilePath,
  outputVideoPath,
  duration,
  baseVolume,
  duckingEnabled,
  fadeInSeconds = MUSIC_DEFAULTS.defaultFadeInSeconds,
  fadeOutSeconds = MUSIC_DEFAULTS.defaultFadeOutSeconds
}) {
  return new Promise((resolve, reject) => {
    const safeDuration = Math.max(
      1,
      Number(duration) || MUSIC_DEFAULTS.defaultDurationSeconds
    );
    const safeFadeOut = Number(
      clampNumber(
        Math.min(
          fadeOutSeconds,
          safeDuration * MUSIC_DEFAULTS.fadeOutBounds.maxRatio
        ),
        MUSIC_DEFAULTS.fadeOutBounds.min,
        MUSIC_DEFAULTS.fadeOutBounds.max,
        MUSIC_DEFAULTS.fadePrecision
      )
    );
    const fadeStart = Math.max(
      0,
      Number((safeDuration - safeFadeOut).toFixed(2))
    );
    const fadeInDuration = Number(
      clampNumber(
        Math.min(
          fadeInSeconds,
          safeDuration * MUSIC_DEFAULTS.fadeInBounds.maxRatio
        ),
        MUSIC_DEFAULTS.fadeInBounds.min,
        MUSIC_DEFAULTS.fadeInBounds.max,
        MUSIC_DEFAULTS.fadePrecision
      )
    );

    const musicPrep = [
      `[1:a]atrim=0:${safeDuration}`,
      `asetpts=PTS-STARTPTS`,
      `volume=${baseVolume}`,
      `afade=t=in:st=0:d=${fadeInDuration}`,
      `afade=t=out:st=${fadeStart}:d=${safeFadeOut}[bg]`
    ].join(',');

    const { threshold, ratio, attack, release, dropoutTransition } =
      MUSIC_DEFAULTS.sidechain;

    const filterComplex = duckingEnabled
      ? [
          musicPrep,
          `[0:a]asplit=2[voice_main][voice_sc]`,
          `[bg][voice_sc]sidechaincompress=threshold=${threshold}:ratio=${ratio}:attack=${attack}:release=${release}[bg_ducked]`,
          `[voice_main][bg_ducked]amix=inputs=2:duration=first:dropout_transition=${dropoutTransition}:normalize=0[aout]`
        ].join(';')
      : [
          musicPrep,
          `[0:a][bg]amix=inputs=2:duration=first:dropout_transition=${dropoutTransition}:normalize=0[aout]`
        ].join(';');

    ffmpeg()
      .input(inputVideoPath)
      .input(musicFilePath)
      .inputOptions(['-stream_loop -1'])
      .complexFilter(filterComplex)
      .outputOptions([
        '-map 0:v:0',
        '-map [aout]',
        '-c:v copy',
        `-c:a ${MUSIC_DEFAULTS.audioCodec}`,
        `-b:a ${MUSIC_DEFAULTS.audioBitrate}`,
        '-shortest'
      ])
      .save(outputVideoPath)
      .on('end', () => resolve(outputVideoPath))
      .on('error', (err) => reject(err));
  });
}

async function applyBackgroundMusic(rawPayload) {
  const masterPayload = ensurePayloadResolvedParams(
    rawPayload?.payload || rawPayload?.data || rawPayload || {}
  );
  const inputRelVideo =
    masterPayload?.video?.videoUrl ||
    masterPayload?.video?.url ||
    masterPayload?.videoUrl ||
    null;

  const jobId =
    masterPayload.jobId ||
    masterPayload?.meta?.jobId ||
    masterPayload?.video?.jobId ||
    `job_${Date.now()}`;

  const resolvedConfig = resolveMusicConfig(masterPayload);

  if (!resolvedConfig.enabled) {
    return {
      videoFileName: masterPayload?.video?.fileName || null,
      videoUrl: inputRelVideo,
      musicApplied: false,
      payload: {
        ...masterPayload,
        music: {
          enabled: false,
          applied: false,
          deferredUntilRender: false
        }
      }
    };
  }

  const resolvedFile = resolveMusicFilePath(resolvedConfig);
  if (resolvedConfig.studioLite && !resolvedFile) throw musicSelectionError('STUDIO_LITE_MUSIC_UNAVAILABLE',
    'The selected music track is unavailable on the render host.');

  if (!inputRelVideo) {
    console.log(
      `🎵 [Música] Job: ${jobId} | User: ${resolvedConfig.userId} | Sin video.videoUrl previo aún; preparando pista [${resolvedConfig.trackKey}] (reset=${resolvedConfig.cycleReset}) para el render final.`
    );
    return {
      videoFileName: null,
      videoUrl: null,
      musicApplied: false,
      trackKey: resolvedConfig.trackKey,
      duckingEnabled: resolvedConfig.duckingEnabled,
      payload: {
        ...masterPayload,
        music: {
          enabled: true,
          applied: false,
          deferredUntilRender: true,
          userId: resolvedConfig.userId,
          preset: resolvedConfig.preset,
          trackKey: resolvedConfig.trackKey,
          trackLabel: resolvedConfig.trackLabel,
          selectionMode: resolvedConfig.selectionMode,
          cycleReset: resolvedConfig.cycleReset,
          fileName: resolvedFile?.fileName || null,
          filePath: resolvedFile?.path || null,
          source: resolvedFile?.source || 'none',
          baseVolume: resolvedConfig.baseVolume,
          duckingEnabled: resolvedConfig.duckingEnabled,
          fadeInSeconds: resolvedConfig.fadeInSeconds,
          fadeOutSeconds: resolvedConfig.fadeOutSeconds
        }
      }
    };
  }

  const inputVideoPath = path.join(PUBLIC_DIR, inputRelVideo.replace(/^\/+/, ''));
  if (!fs.existsSync(inputVideoPath)) {
    throw new Error(`No se encontró el video base en disco: ${inputVideoPath}`);
  }

  if (!resolvedFile) {
    throw new Error(
      `No hay pistas de música disponibles en ${MUSIC_LIBRARY_DIR}. Coloca al menos un archivo .mp3 (por ejemplo ${resolvedConfig.catalogFileName}).`
    );
  }

  const videoDuration = await getMediaDuration(inputVideoPath);
  const finalFileName = `${jobId}_final_with_music.mp4`;
  const finalOutputPath = path.join(VIDEO_OUTPUT_DIR, finalFileName);

  console.log(
    `🎵 [Música] Job: ${jobId} | User: ${resolvedConfig.userId} | Track: ${resolvedConfig.trackKey} (${resolvedFile.fileName} / ${resolvedFile.source}) | Reset: ${resolvedConfig.cycleReset} | Volumen: ${resolvedConfig.baseVolume} | Ducking: ${resolvedConfig.duckingEnabled}`
  );

  await mixBackgroundMusicWithVideo({
    inputVideoPath,
    musicFilePath: resolvedFile.path,
    outputVideoPath: finalOutputPath,
    duration: videoDuration,
    baseVolume: resolvedConfig.baseVolume,
    duckingEnabled: resolvedConfig.duckingEnabled,
    fadeInSeconds: resolvedConfig.fadeInSeconds,
    fadeOutSeconds: resolvedConfig.fadeOutSeconds
  });

  if (
    fs.existsSync(finalOutputPath) &&
    fs.statSync(finalOutputPath).size > 0 &&
    fs.existsSync(inputVideoPath) &&
    path.resolve(inputVideoPath) !== path.resolve(finalOutputPath)
  ) {
    fs.unlinkSync(inputVideoPath);
  }

  const finalVideoUrl = `/videos/${finalFileName}`;
  console.log(`✅ [Música] Video final con música listo en: ${finalVideoUrl}`);

  const updatedPayload = {
    ...masterPayload,
    music: {
      enabled: true,
      applied: true,
      deferredUntilRender: false,
      userId: resolvedConfig.userId,
      preset: resolvedConfig.preset,
      trackKey: resolvedConfig.trackKey,
      trackLabel: resolvedConfig.trackLabel,
      selectionMode: resolvedConfig.selectionMode,
      cycleReset: resolvedConfig.cycleReset,
      fileName: resolvedFile.fileName,
      source: resolvedFile.source,
      baseVolume: resolvedConfig.baseVolume,
      duckingEnabled: resolvedConfig.duckingEnabled,
      fadeInSeconds: resolvedConfig.fadeInSeconds,
      fadeOutSeconds: resolvedConfig.fadeOutSeconds,
      mixedAt: new Date().toISOString()
    },
    video: {
      ...(masterPayload.video || {}),
      previousVideoUrl: inputRelVideo,
      fileName: finalFileName,
      videoUrl: finalVideoUrl,
      hasBackgroundMusic: true
    }
  };

  return {
    videoFileName: finalFileName,
    videoUrl: finalVideoUrl,
    musicApplied: true,
    trackKey: resolvedConfig.trackKey,
    duckingEnabled: resolvedConfig.duckingEnabled,
    payload: updatedPayload
  };
}

module.exports = {
  applyBackgroundMusic,
  selectBackgroundMusic: applyBackgroundMusic,
  resolveMusicConfig,
  MUSIC_CATALOG
};
