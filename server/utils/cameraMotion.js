// utils/cameraMotion.js
const {
  MOTION_DEFAULTS: GLOBAL_MOTION_DEFAULTS,
  RENDER_DEFAULTS,
  VISUAL_DEFAULTS,
  CAMERA_MOTION_PROFILES: GLOBAL_CAMERA_MOTION_PROFILES,
  BASE_PRESET_MOTION_MAP: GLOBAL_BASE_PRESET_MOTION_MAP,
  PRESETS,
  PRESET_VARIANTS,
  resolvePresetKey
} = require('../config/globals');
const { normalizeVariantToken } = require('../config/params/presetParams');

const MOTION_DEFAULTS = {
  defaultMotionType:
    GLOBAL_MOTION_DEFAULTS?.defaultMotionType ||
    VISUAL_DEFAULTS?.defaultMotion ||
    'slow_zoom_in',
  defaultEasing: GLOBAL_MOTION_DEFAULTS?.defaultEasing || 'easeInOut',
  minZoom: GLOBAL_MOTION_DEFAULTS?.minZoom ?? 1.0,
  reverseZoomFactor: GLOBAL_MOTION_DEFAULTS?.reverseZoomFactor ?? 0.85,
  globalBiasFactor: GLOBAL_MOTION_DEFAULTS?.globalBiasFactor ?? 0.15,
  safeRatioMin: GLOBAL_MOTION_DEFAULTS?.safeRatioMin ?? 0.28,
  safeRatioMax: GLOBAL_MOTION_DEFAULTS?.safeRatioMax ?? 0.72,
  safeRatioDefault: GLOBAL_MOTION_DEFAULTS?.safeRatioDefault ?? 0.5,
  safeVerticalClampMin: GLOBAL_MOTION_DEFAULTS?.safeVerticalClampMin ?? 0.45,
  safeVerticalClampMax: GLOBAL_MOTION_DEFAULTS?.safeVerticalClampMax ?? 0.55,
  safeVerticalSpreadFactor:
    GLOBAL_MOTION_DEFAULTS?.safeVerticalSpreadFactor ?? 0.45,
  topMarginRatioFallback: RENDER_DEFAULTS?.safeZones?.topMarginRatio ?? 0.08,
  bottomMarginRatioFallback:
    RENDER_DEFAULTS?.safeZones?.bottomMarginRatio ?? 0.12,
  minFps: GLOBAL_MOTION_DEFAULTS?.minFps ?? 15,
  defaultFps:
    GLOBAL_MOTION_DEFAULTS?.defaultFps ||
    RENDER_DEFAULTS?.defaultFps ||
    30,
  minClipDurationSeconds:
    GLOBAL_MOTION_DEFAULTS?.minClipDurationSeconds ?? 1,
  defaultClipDurationSeconds:
    GLOBAL_MOTION_DEFAULTS?.defaultClipDurationSeconds ?? 4,
  preScaleFactor: GLOBAL_MOTION_DEFAULTS?.preScaleFactor ?? 1.3
};

const MINIMAL_FALLBACK_PROFILES = {
  slow_zoom_in: {
    baseZoom: 1.02,
    zoomDelta: 0.11,
    panXAmplitude: 0.06,
    panXCycles: 0.5,
    panXPhase: 0,
    basePanY: 0.48,
    panYAmplitude: 0.02,
    panYCycles: 0.5,
    panYPhase: 0,
    easing: 'easeInOut'
  },
  punch_zoom_in: {
    baseZoom: 1.02,
    zoomDelta: 0.16,
    panXAmplitude: 0.08,
    panXCycles: 0.5,
    panXPhase: 0,
    basePanY: 0.44,
    panYAmplitude: 0.02,
    panYCycles: 0.5,
    panYPhase: 0,
    easing: 'easeOut'
  },
  dynamic_pan: {
    baseZoom: 1.07,
    zoomDelta: 0.05,
    panXAmplitude: 0.15,
    panXCycles: 0.85,
    panXPhase: 0,
    basePanY: 0.48,
    panYAmplitude: 0.03,
    panYCycles: 0.6,
    panYPhase: Math.PI / 2,
    easing: 'easeInOut'
  },
  smooth_drift: {
    baseZoom: 1.03,
    zoomDelta: 0.1,
    panXAmplitude: 0.08,
    panXCycles: 0.5,
    panXPhase: 0,
    basePanY: 0.48,
    panYAmplitude: 0.02,
    panYCycles: 0.5,
    panYPhase: 0,
    easing: 'easeInOut'
  },
  documentary_glide: {
    baseZoom: 1.01,
    zoomDelta: 0.085,
    panXAmplitude: 0.045,
    panXCycles: 0.4,
    panXPhase: 0,
    basePanY: 0.49,
    panYAmplitude: 0.015,
    panYCycles: 0.4,
    panYPhase: 0,
    easing: 'linear'
  },
  noir_drift: {
    baseZoom: 1.02,
    zoomDelta: 0.095,
    panXAmplitude: 0.065,
    panXCycles: 0.45,
    panXPhase: Math.PI / 6,
    basePanY: 0.48,
    panYAmplitude: 0.02,
    panYCycles: 0.45,
    panYPhase: 0,
    easing: 'easeInOut'
  },
  dramatic_push: {
    baseZoom: 1.02,
    zoomDelta: 0.14,
    panXAmplitude: 0.07,
    panXCycles: 0.5,
    panXPhase: 0,
    basePanY: 0.48,
    panYAmplitude: 0.02,
    panYCycles: 0.5,
    panYPhase: 0,
    easing: 'easeOut'
  },
  explainer_pull: {
    baseZoom: 1.15,
    zoomDelta: -0.12,
    panXAmplitude: 0.04,
    panXCycles: 0.4,
    panXPhase: 0,
    basePanY: 0.49,
    panYAmplitude: 0.015,
    panYCycles: 0.4,
    panYPhase: 0,
    easing: 'easeOut'
  },
  luxury_silk: {
    baseZoom: 1.02,
    zoomDelta: 0.08,
    panXAmplitude: 0.065,
    panXCycles: 0.45,
    panXPhase: 0,
    basePanY: 0.49,
    panYAmplitude: 0.012,
    panYCycles: 0.45,
    panYPhase: 0,
    easing: 'easeInOut'
  },
  tech_scan: {
    baseZoom: 1.12,
    zoomDelta: -0.09,
    panXAmplitude: 0.085,
    panXCycles: 0.65,
    panXPhase: 0,
    basePanY: 0.49,
    panYAmplitude: 0.02,
    panYCycles: 0.5,
    panYPhase: 0,
    easing: 'linear'
  },
  corporate_steady: {
    baseZoom: 1.02,
    zoomDelta: 0.065,
    panXAmplitude: 0.045,
    panXCycles: 0.4,
    panXPhase: 0,
    basePanY: 0.49,
    panYAmplitude: 0.01,
    panYCycles: 0.4,
    panYPhase: 0,
    easing: 'linear'
  }
};

const MINIMAL_FALLBACK_PRESET_MAP = {
  netflix: 'dramatic_push',
  mr_beast: 'punch_zoom_in',
  tiktok_viral: 'dynamic_pan',
  luxury: 'luxury_silk',
  luxury_brand: 'luxury_silk',
  tech: 'tech_scan',
  tech_modern: 'tech_scan',
  dark_mystery: 'noir_drift',
  documentary: 'documentary_glide',
  cinematic: 'smooth_drift',
  educational: 'explainer_pull',
  minimalist: 'corporate_steady',
  default: 'slow_zoom_in'
};

const CAMERA_MOTION_PROFILES = {
  ...MINIMAL_FALLBACK_PROFILES,
  ...(GLOBAL_CAMERA_MOTION_PROFILES || {})
};

const BASE_PRESET_MOTION_MAP = {
  ...MINIMAL_FALLBACK_PRESET_MAP,
  ...(GLOBAL_BASE_PRESET_MOTION_MAP || {})
};

function resolveMotionType(
  presetOrMotion = MOTION_DEFAULTS.defaultMotionType,
  variant = null
) {
  const variantToken = variant ? normalizeVariantToken(variant) : null;
  if (variantToken && PRESET_VARIANTS?.[variantToken]?.motion) {
    return PRESET_VARIANTS[variantToken].motion;
  }

  const token = normalizeVariantToken(presetOrMotion);
  if (PRESET_VARIANTS?.[token]?.motion) {
    return PRESET_VARIANTS[token].motion;
  }
  if (CAMERA_MOTION_PROFILES[token]) {
    return token;
  }
  const baseKey = resolvePresetKey(token);
  const configuredMotion = PRESETS?.[baseKey]?.renderDirective?.cameraMotion;
  return (
    PRESETS?.[baseKey]?.motion ||
    BASE_PRESET_MOTION_MAP[baseKey] ||
    (Object.hasOwn(CAMERA_MOTION_PROFILES, configuredMotion) ? configuredMotion : null) ||
    CAMERA_MOTION_PROFILES[baseKey]?.motion ||
    MOTION_DEFAULTS.defaultMotionType
  );
}

function getMotionProfile(
  motionType = MOTION_DEFAULTS.defaultMotionType,
  variant = null
) {
  const resolvedType = resolveMotionType(motionType, variant);
  return (
    CAMERA_MOTION_PROFILES[resolvedType] ||
    CAMERA_MOTION_PROFILES[MOTION_DEFAULTS.defaultMotionType] ||
    MINIMAL_FALLBACK_PROFILES.slow_zoom_in
  );
}

function applyEasing(t = 0, easing = MOTION_DEFAULTS.defaultEasing) {
  const x = Math.max(0, Math.min(1, Number(t) || 0));
  switch (easing) {
    case 'linear':
      return x;
    case 'easeOut':
      return 1 - Math.pow(1 - x, 2);
    case 'easeInOut':
    default:
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

function clampSafeRatio(
  value,
  min = MOTION_DEFAULTS.safeRatioMin,
  max = MOTION_DEFAULTS.safeRatioMax
) {
  const num = Number(value);
  if (!Number.isFinite(num)) return MOTION_DEFAULTS.safeRatioDefault;
  return Math.max(min, Math.min(max, num));
}

function sampleCameraState({
  motionType = MOTION_DEFAULTS.defaultMotionType,
  variant = null,
  t = 0,
  sceneIndex = 0,
  safeZones = null,
  globalStartSec = 0,
  globalEndSec = null,
  totalVideoDuration = null
}) {
  const clampedT = Math.max(0, Math.min(1, Number(t) || 0));
  const profile = getMotionProfile(motionType, variant);
  const easedT = applyEasing(clampedT, profile.easing);

  const hasNegativeZoom = Number(profile.zoomDelta) < 0;
  const reverseDirection = sceneIndex % 2 === 1;
  const effectiveZoomT = hasNegativeZoom
    ? easedT
    : reverseDirection
      ? 1 - easedT * MOTION_DEFAULTS.reverseZoomFactor
      : easedT;

  const z = Math.max(
    MOTION_DEFAULTS.minZoom,
    profile.baseZoom + profile.zoomDelta * effectiveZoomT
  );

  const xDir = sceneIndex % 2 === 0 ? 1 : -1;
  const yDir = sceneIndex % 2 === 0 ? -1 : 1;

  const safeTotalDur =
    totalVideoDuration && Number(totalVideoDuration) > 0
      ? Number(totalVideoDuration)
      : null;
  const globalBias = safeTotalDur
    ? ((Number(globalStartSec) || 0) / safeTotalDur) *
      MOTION_DEFAULTS.globalBiasFactor
    : 0;

  const xWave =
    profile.panXAmplitude && profile.panXCycles
      ? xDir *
        profile.panXAmplitude *
        Math.sin(
          2 * Math.PI * profile.panXCycles * easedT +
            (profile.panXPhase || 0) +
            globalBias
        )
      : 0;

  const topSafe =
    Number(safeZones?.topMarginRatio) || MOTION_DEFAULTS.topMarginRatioFallback;
  const bottomSafe =
    Number(safeZones?.bottomMarginRatio) ||
    MOTION_DEFAULTS.bottomMarginRatioFallback;
  const safeMinY = Math.max(
    MOTION_DEFAULTS.safeRatioMin,
    Math.min(
      MOTION_DEFAULTS.safeVerticalClampMin,
      MOTION_DEFAULTS.safeRatioDefault -
        (MOTION_DEFAULTS.safeRatioDefault - topSafe) *
          MOTION_DEFAULTS.safeVerticalSpreadFactor
    )
  );
  const safeMaxY = Math.min(
    MOTION_DEFAULTS.safeRatioMax,
    Math.max(
      MOTION_DEFAULTS.safeVerticalClampMax,
      MOTION_DEFAULTS.safeRatioDefault +
        (MOTION_DEFAULTS.safeRatioDefault - bottomSafe) *
          MOTION_DEFAULTS.safeVerticalSpreadFactor
    )
  );

  const yWave =
    profile.panYAmplitude && profile.panYCycles
      ? yDir *
        profile.panYAmplitude *
        Math.sin(
          2 * Math.PI * profile.panYCycles * easedT + (profile.panYPhase || 0)
        )
      : 0;

  return {
    z,
    xRatio: clampSafeRatio(
      MOTION_DEFAULTS.safeRatioDefault + xWave,
      MOTION_DEFAULTS.safeRatioMin,
      MOTION_DEFAULTS.safeRatioMax
    ),
    yRatio: clampSafeRatio(profile.basePanY + yWave, safeMinY, safeMaxY)
  };
}

function buildMotionFilter({
  width,
  height,
  duration,
  fps,
  motionType = MOTION_DEFAULTS.defaultMotionType,
  variant = null,
  sceneIndex = 0,
  safeZones = null,
  globalStartSec = 0,
  globalEndSec = null,
  totalVideoDuration = null
}) {
  const safeFps = Math.max(
    MOTION_DEFAULTS.minFps,
    Number(fps) || MOTION_DEFAULTS.defaultFps
  );
  const totalFrames = Math.max(
    2,
    Math.round(
      Math.max(
        MOTION_DEFAULTS.minClipDurationSeconds,
        Number(duration) || MOTION_DEFAULTS.defaultClipDurationSeconds
      ) * safeFps
    )
  );

  const preScaleW = Math.round(width * MOTION_DEFAULTS.preScaleFactor);
  const preScaleH = Math.round(height * MOTION_DEFAULTS.preScaleFactor);

  const startState = sampleCameraState({
    motionType,
    variant,
    t: 0,
    sceneIndex,
    safeZones,
    globalStartSec,
    globalEndSec,
    totalVideoDuration
  });
  const endState = sampleCameraState({
    motionType,
    variant,
    t: 1,
    sceneIndex,
    safeZones,
    globalStartSec,
    globalEndSec,
    totalVideoDuration
  });

  const denom = Math.max(1, totalFrames - 1);
  const progressExpr = `(on/${denom})`;

  const zExpr = `'(${startState.z.toFixed(5)}+(${(endState.z - startState.z).toFixed(5)})*${progressExpr})'`;
  const xExpr = `'(iw-ow)*(${startState.xRatio.toFixed(5)}+(${(endState.xRatio - startState.xRatio).toFixed(5)})*${progressExpr})'`;
  const yExpr = `'(ih-oh)*(${startState.yRatio.toFixed(5)}+(${(endState.yRatio - startState.yRatio).toFixed(5)})*${progressExpr})'`;

  return [
    `scale=${preScaleW}:${preScaleH}:force_original_aspect_ratio=increase`,
    `crop=${preScaleW}:${preScaleH}:(iw-${preScaleW})/2:(ih-${preScaleH})/2`,
    `zoompan=z=${zExpr}:x=${xExpr}:y=${yExpr}:d=${totalFrames}:s=${width}x${height}:fps=${safeFps}`
  ].join(',');
}

function buildBaseVideoFilter({
  width,
  height,
  duration,
  fps,
  presetConfig,
  presetKey = null,
  variant = null,
  sceneIndex = 0,
  safeZones = null,
  applyCameraMotion = true,
  globalStartSec = 0,
  globalEndSec = null,
  totalVideoDuration = null
}) {
  const safeFps = Math.max(
    MOTION_DEFAULTS.minFps,
    Number(fps) || MOTION_DEFAULTS.defaultFps
  );
  const resolvedSource =
    variant ||
    presetKey ||
    presetConfig?.motion ||
    presetConfig?.key ||
    MOTION_DEFAULTS.defaultMotionType;
  const parts = [];

  if (applyCameraMotion) {
    parts.push(
      buildMotionFilter({
        width,
        height,
        duration,
        fps: safeFps,
        motionType: resolvedSource,
        variant,
        sceneIndex,
        safeZones,
        globalStartSec,
        globalEndSec,
        totalVideoDuration
      })
    );
  } else {
    parts.push(
      `fps=${safeFps}`,
      `scale=${width}:${height}:force_original_aspect_ratio=increase`,
      `crop=${width}:${height}:(iw-${width})/2:(ih-${height})/2`
    );
  }

  if (presetConfig?.eqFilter) {
    parts.push(presetConfig.eqFilter);
  }

  return parts.join(',');
}

module.exports = {
  CAMERA_MOTION_PROFILES,
  BASE_PRESET_MOTION_MAP,
  resolveMotionType,
  getMotionProfile,
  sampleCameraState,
  buildMotionFilter,
  buildBaseVideoFilter
};
