// server/config/params/subtitleParams.js
const { GLOBALS, RENDER_DEFAULTS, PLAN_POLICIES } = require('../globals');
const { resolveFormatParams } = require('./formatParams');
const { normalizePresetKey, resolveVariantKey } = require('./presetParams');
const {
  SUBTITLE_STYLE_CATALOG,
  resolveSubtitleStyle,
  getPresetSubtitleStyle
} = require('../../utils/subtitleStyles');

const GLOBAL_SUBTITLE =
  GLOBALS && typeof GLOBALS.SUBTITLE_DEFAULTS === 'object'
    ? GLOBALS.SUBTITLE_DEFAULTS
    : {};
const GLOBAL_SYNC =
  GLOBAL_SUBTITLE && typeof GLOBAL_SUBTITLE.sync === 'object'
    ? GLOBAL_SUBTITLE.sync
    : {};

const SUBTITLE_PARAM_DEFAULTS = {
  defaultPreset: GLOBAL_SUBTITLE.defaultPreset || 'default',
  verticalRatioKey: GLOBAL_SUBTITLE.verticalAspectRatio || '9:16',
  defaultAspectRatio:
    GLOBAL_SUBTITLE.defaultAspectRatio ||
    RENDER_DEFAULTS?.defaultAspectRatio ||
    PLAN_POLICIES?.free_trial?.defaultAspectRatio ||
    '9:16',
  defaultResolution:
    GLOBAL_SUBTITLE.defaultResolution ||
    RENDER_DEFAULTS?.defaultResolution ||
    '720p',
  defaultPlan: GLOBAL_SUBTITLE.defaultPlan || 'free_trial',
  defaultBottomRatioVertical:
    GLOBAL_SUBTITLE.defaultBottomRatioVertical ?? 0.84,
  defaultBottomRatioHorizontal:
    GLOBAL_SUBTITLE.defaultBottomRatioHorizontal ?? 0.88,
  defaultMaxLineWidthRatio:
    GLOBAL_SUBTITLE.defaultMaxLineWidthRatio ?? 0.84,
  sync: {
    enabledByDefault: GLOBAL_SYNC.enabledByDefault ?? true,
    stripVoiceTags: GLOBAL_SYNC.stripVoiceTags ?? true,
    maxCharsPerLineByRatio: {
      '9:16': 26,
      '1:1': 32,
      '16:9': 44,
      ...(GLOBAL_SYNC.maxCharsPerLineByRatio || {})
    },
    maxLinesPerCue: GLOBAL_SYNC.maxLinesPerCue ?? 2,
    maxWordsPerCueByPreset: {
      viral_social: 4,
      tiktok_viral: 4,
      mr_beast: 3,
      animated_entertainment: 5,
      educational: 6,
      documentary: 6,
      cinematic: 6,
      default: 7,
      ...(GLOBAL_SYNC.maxWordsPerCueByPreset || {})
    },
    minCueDurationSec: GLOBAL_SYNC.minCueDurationSec ?? 0.45,
    maxCueDurationSec: GLOBAL_SYNC.maxCueDurationSec ?? 4.2,
    gapMergeThresholdSec: GLOBAL_SYNC.gapMergeThresholdSec ?? 0.12,
    defaultMaxCharsPerLine: GLOBAL_SYNC.defaultMaxCharsPerLine ?? 32
  }
};

const VARIANT_SUBTITLE_OVERRIDES = Object.entries(SUBTITLE_STYLE_CATALOG).reduce(
  (acc, [presetKey, entry]) => {
    if (entry?.base) {
      acc[presetKey] = entry.base;
    }
    if (entry?.variants && typeof entry.variants === 'object') {
      for (const [variantKey, variantCfg] of Object.entries(entry.variants)) {
        acc[variantKey] = {
          ...(entry.base || {}),
          ...variantCfg
        };
      }
    }
    return acc;
  },
  {}
);

const SUBTITLE_SYNC_RULES = {
  ...SUBTITLE_PARAM_DEFAULTS.sync
};

function resolveSubtitleStyleKey({
  preset = SUBTITLE_PARAM_DEFAULTS.defaultPreset,
  variant = null,
  explicitStyle = null
} = {}) {
  const defaultPreset = SUBTITLE_PARAM_DEFAULTS.defaultPreset;

  if (explicitStyle) {
    const cleanedExplicit = String(explicitStyle)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
    const matchedKey = Object.keys(VARIANT_SUBTITLE_OVERRIDES).find(
      (k) =>
        k === cleanedExplicit ||
        VARIANT_SUBTITLE_OVERRIDES[k]?.style === cleanedExplicit ||
        VARIANT_SUBTITLE_OVERRIDES[k]?.effectStyle === cleanedExplicit
    );
    if (matchedKey) return matchedKey;
  }

  const variantKey = resolveVariantKey(variant || preset);
  if (variantKey && VARIANT_SUBTITLE_OVERRIDES[variantKey]) {
    return variantKey;
  }

  const presetKey = normalizePresetKey(preset);
  return Object.prototype.hasOwnProperty.call(VARIANT_SUBTITLE_OVERRIDES, presetKey)
    ? presetKey
    : defaultPreset;
}

function resolveSubtitleParams({
  preset = SUBTITLE_PARAM_DEFAULTS.defaultPreset,
  variant = null,
  aspectRatio = SUBTITLE_PARAM_DEFAULTS.defaultAspectRatio,
  resolution = SUBTITLE_PARAM_DEFAULTS.defaultResolution,
  plan = SUBTITLE_PARAM_DEFAULTS.defaultPlan,
  explicitStyle = null,
  styleOverrides = {},
  syncOverrides = {}
} = {}) {
  const formatCfg = resolveFormatParams({ aspectRatio, resolution });
  const isVertical =
    formatCfg.aspectRatio === SUBTITLE_PARAM_DEFAULTS.verticalRatioKey;

  const normalizedPresetKey = normalizePresetKey(preset);
  const resolvedVariant = resolveVariantKey(variant || preset) || variant || null;

  const resolvedPack = resolveSubtitleStyle({
    preset: normalizedPresetKey,
    presetVariant: resolvedVariant,
    aspectRatio: formatCfg.aspectRatio,
    resolution: formatCfg.resolution,
    plan
  });

  const styleKey = resolveSubtitleStyleKey({
    preset: normalizedPresetKey,
    variant: resolvedVariant,
    explicitStyle
  });

  const baseStyle =
    VARIANT_SUBTITLE_OVERRIDES[styleKey] ||
    resolvedPack.style ||
    getPresetSubtitleStyle(SUBTITLE_PARAM_DEFAULTS.defaultPreset);

  const mergedStyle = {
    ...baseStyle,
    ...(styleOverrides[styleKey] || styleOverrides[normalizedPresetKey] || {})
  };

  const fallbackBottomRatio = isVertical
    ? SUBTITLE_PARAM_DEFAULTS.defaultBottomRatioVertical
    : SUBTITLE_PARAM_DEFAULTS.defaultBottomRatioHorizontal;

  const bottomRatio = isVertical
    ? mergedStyle.bottomRatio9x16 ??
      formatCfg.safeZones?.subtitleBottomRatio ??
      fallbackBottomRatio
    : mergedStyle.bottomRatioDefault ??
      formatCfg.safeZones?.subtitleBottomRatio ??
      fallbackBottomRatio;

  const maxLineWidthRatio = Math.min(
    mergedStyle.maxLineWidthRatio ??
      SUBTITLE_PARAM_DEFAULTS.defaultMaxLineWidthRatio,
    formatCfg.safeZones?.subtitleMaxWidthRatio ??
      SUBTITLE_PARAM_DEFAULTS.defaultMaxLineWidthRatio
  );

  const maxCharsPerLineByRatio = {
    ...SUBTITLE_SYNC_RULES.maxCharsPerLineByRatio,
    ...(resolvedPack.sync?.maxCharsPerLineByRatio || {}),
    ...(syncOverrides.maxCharsPerLineByRatio || {})
  };

  const maxWordsPerCueByPreset = {
    ...SUBTITLE_SYNC_RULES.maxWordsPerCueByPreset,
    ...(resolvedPack.sync?.maxWordsPerCueByPreset || {}),
    ...(syncOverrides.maxWordsPerCueByPreset || {})
  };

  const sync = {
    ...SUBTITLE_SYNC_RULES,
    ...(resolvedPack.sync || {}),
    ...syncOverrides,
    maxCharsPerLineByRatio,
    maxWordsPerCueByPreset,
    maxCharsPerLine:
      syncOverrides.maxCharsPerLine ??
      maxCharsPerLineByRatio[formatCfg.aspectRatio] ??
      resolvedPack.sync?.maxCharsPerLine ??
      SUBTITLE_SYNC_RULES.defaultMaxCharsPerLine,
    maxWordsPerCue:
      syncOverrides.maxWordsPerCue ??
      resolvedPack.sync?.maxWordsPerCue ??
      maxWordsPerCueByPreset[normalizedPresetKey] ??
      maxWordsPerCueByPreset[SUBTITLE_PARAM_DEFAULTS.defaultPreset]
  };

  return {
    styleKey,
    variantKey: resolvedPack.variantKey,
    aspectRatio: formatCfg.aspectRatio,
    resolution: formatCfg.resolution,
    style: {
      ...mergedStyle,
      bottomRatio,
      maxLineWidthRatio
    },
    sync,
    videoMeta: resolvedPack.videoMeta
  };
}

module.exports = {
  SUBTITLE_STYLE_CATALOG,
  VARIANT_SUBTITLE_OVERRIDES,
  SUBTITLE_SYNC_RULES,
  resolveSubtitleStyleKey,
  resolveSubtitleParams
};
