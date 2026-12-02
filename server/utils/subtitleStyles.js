// server/utils/subtitleStyles.js
const {
  SUBTITLE_DEFAULTS: GLOBAL_SUBTITLE_DEFAULTS,
  DEFAULT_SUBTITLE_STYLE: GLOBAL_DEFAULT_SUBTITLE_STYLE,
  SUBTITLE_STYLE_CATALOG: GLOBAL_SUBTITLE_STYLE_CATALOG,
  PRESETS,
  PRESET_SUBTITLE_STYLES,
  RENDER_DEFAULTS,
  PLAN_POLICIES,
  PRESET_VARIANTS,
  normalizePresetToken,
  resolvePresetKey
} = require('../config/globals');

const GLOBAL_PRESET_SUBTITLE_STYLES =
  PRESET_SUBTITLE_STYLES && typeof PRESET_SUBTITLE_STYLES === 'object'
    ? PRESET_SUBTITLE_STYLES
    : {};

const SUBTITLE_DEFAULTS = {
  defaultPreset: GLOBAL_SUBTITLE_DEFAULTS?.defaultPreset || 'default',
  defaultAspectRatio:
    GLOBAL_SUBTITLE_DEFAULTS?.defaultAspectRatio ||
    PLAN_POLICIES?.free_trial?.defaultAspectRatio ||
    '9:16',
  defaultResolution:
    GLOBAL_SUBTITLE_DEFAULTS?.defaultResolution ||
    RENDER_DEFAULTS?.defaultResolution ||
    '720p',
  defaultPlan: GLOBAL_SUBTITLE_DEFAULTS?.defaultPlan || 'free_trial',
  freeTrialEffectStyle:
    GLOBAL_SUBTITLE_DEFAULTS?.freeTrialEffectStyle || 'static_basic',
  videoModes: {
    static: GLOBAL_SUBTITLE_DEFAULTS?.videoModes?.static || 'static',
    presetStyled:
      GLOBAL_SUBTITLE_DEFAULTS?.videoModes?.presetStyled || 'preset_styled'
  },
  sync: {
    enabledByDefault:
      GLOBAL_SUBTITLE_DEFAULTS?.sync?.enabledByDefault ?? true,
    stripVoiceTags: GLOBAL_SUBTITLE_DEFAULTS?.sync?.stripVoiceTags ?? true,
    maxLinesPerCue: GLOBAL_SUBTITLE_DEFAULTS?.sync?.maxLinesPerCue ?? 2,
    minCueDurationSec:
      GLOBAL_SUBTITLE_DEFAULTS?.sync?.minCueDurationSec ?? 0.45,
    maxCueDurationSec:
      GLOBAL_SUBTITLE_DEFAULTS?.sync?.maxCueDurationSec ?? 4.2,
    gapMergeThresholdSec:
      GLOBAL_SUBTITLE_DEFAULTS?.sync?.gapMergeThresholdSec ?? 0.12,
    defaultMaxCharsPerLine:
      GLOBAL_SUBTITLE_DEFAULTS?.sync?.defaultMaxCharsPerLine ?? 26
  }
};

const BASE_SUBTITLE_STYLE = {
  effectStyle: 'standard_enhanced',
  style: 'standard_enhanced',
  fontFamily: 'Inter',
  fontWeight: '600',
  fontFile: null,
  rgba: [248, 246, 242, 255],
  outlineRgba: [10, 10, 12, 240],
  boxRgba: [10, 10, 12, 0],
  showBox: false,
  fontScale: 1.0,
  bottomRatio9x16: 0.84,
  bottomRatioDefault: 0.88,
  maxLineWidthRatio: 0.84,
  lineGapScale: 1.4,
  maxWordsPerCue: 7,
  maxCharsPerLineByRatio: {
    '9:16': 26,
    '1:1': 32,
    '16:9': 44
  }
};

const DEFAULT_SUBTITLE_STYLE = {
  ...BASE_SUBTITLE_STYLE,
  ...(GLOBAL_DEFAULT_SUBTITLE_STYLE || {})
};

const MINIMAL_FALLBACK_CATALOG = {
  default: {
    base: { ...DEFAULT_SUBTITLE_STYLE },
    variants: {}
  }
};

function mergeCatalogWithGlobals(baseCatalog, globalCatalog) {
  const merged = { ...baseCatalog };
  if (!globalCatalog || typeof globalCatalog !== 'object') {
    return merged;
  }

  for (const [key, entry] of Object.entries(globalCatalog)) {
    if (!entry || typeof entry !== 'object') continue;
    const current = merged[key] || {
      base: { ...DEFAULT_SUBTITLE_STYLE },
      variants: {}
    };
    merged[key] = {
      base: { ...current.base, ...(entry.base || {}) },
      variants: { ...(current.variants || {}), ...(entry.variants || {}) }
    };
  }
  return merged;
}

const SUBTITLE_STYLE_CATALOG = mergeCatalogWithGlobals(
  MINIMAL_FALLBACK_CATALOG,
  GLOBAL_SUBTITLE_STYLE_CATALOG
);

function normalizeToken(value) {
  if (!value || typeof value !== 'string') return '';
  if (typeof normalizePresetToken === 'function') {
    return normalizePresetToken(value);
  }
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function normalizePlanKey(rawPlan) {
  const normalized = normalizeToken(rawPlan);
  if (!normalized) return SUBTITLE_DEFAULTS.defaultPlan;
  if (PLAN_POLICIES && Object.prototype.hasOwnProperty.call(PLAN_POLICIES, normalized)) {
    return normalized;
  }
  return normalized;
}

function resolvePresetToken(rawPreset) {
  const token = normalizeToken(rawPreset);
  if (!token) return null;

  const resolvedKey =
    typeof resolvePresetKey === 'function' ? resolvePresetKey(token) : token;

  if (resolvedKey && SUBTITLE_STYLE_CATALOG[resolvedKey]) {
    return resolvedKey;
  }

  if (SUBTITLE_STYLE_CATALOG[token]) {
    return token;
  }

  if (resolvedKey && PRESETS?.[resolvedKey]) {
    return resolvedKey;
  }

  return resolvedKey || token;
}

function findVariantOwnerPreset(variantToken) {
  if (!variantToken) return null;

  if (PRESET_VARIANTS?.[variantToken]?.preset) {
    const mapped = resolvePresetToken(PRESET_VARIANTS[variantToken].preset);
    if (mapped && SUBTITLE_STYLE_CATALOG[mapped]) {
      return mapped;
    }
  }

  for (const [presetKey, entry] of Object.entries(SUBTITLE_STYLE_CATALOG)) {
    if (
      entry?.variants &&
      Object.prototype.hasOwnProperty.call(entry.variants, variantToken)
    ) {
      return presetKey;
    }
  }
  return null;
}

function buildMaxWordsPerCueByPreset() {
  const map = {};
  for (const [presetKey, entry] of Object.entries(SUBTITLE_STYLE_CATALOG)) {
    const words =
      entry?.base?.maxWordsPerCue ??
      GLOBAL_PRESET_SUBTITLE_STYLES[presetKey]?.maxWordsPerCue ??
      DEFAULT_SUBTITLE_STYLE.maxWordsPerCue;
    map[presetKey] = words;
  }
  return map;
}

function resolveSubtitleStyle({
  preset = SUBTITLE_DEFAULTS.defaultPreset,
  presetVariant = null,
  aspectRatio = SUBTITLE_DEFAULTS.defaultAspectRatio,
  resolution = SUBTITLE_DEFAULTS.defaultResolution,
  plan = SUBTITLE_DEFAULTS.defaultPlan
} = {}) {
  const defaultPreset = SUBTITLE_DEFAULTS.defaultPreset;
  const resolvedPreset = resolvePresetToken(preset);
  const variantToken = presetVariant ? normalizeToken(presetVariant) : null;
  const variantOwnerPreset = variantToken
    ? findVariantOwnerPreset(variantToken)
    : null;

  const effectivePresetKey =
    (resolvedPreset && SUBTITLE_STYLE_CATALOG[resolvedPreset]
      ? resolvedPreset
      : null) ||
    variantOwnerPreset ||
    defaultPreset;

  const presetEntry =
    SUBTITLE_STYLE_CATALOG[effectivePresetKey] ||
    SUBTITLE_STYLE_CATALOG[defaultPreset] || {
      base: DEFAULT_SUBTITLE_STYLE,
      variants: {}
    };

  const hasVariant = Boolean(
    variantToken &&
      presetEntry.variants &&
      Object.prototype.hasOwnProperty.call(presetEntry.variants, variantToken)
  );

  const variantKey = hasVariant ? variantToken : null;
  const variantOverride = hasVariant ? presetEntry.variants[variantToken] : {};
  const globalPresetStyleHint =
    GLOBAL_PRESET_SUBTITLE_STYLES[effectivePresetKey] || {};

  const merged = {
    ...DEFAULT_SUBTITLE_STYLE,
    ...globalPresetStyleHint,
    ...(presetEntry.base || {}),
    ...variantOverride
  };

  const isVertical = aspectRatio === '9:16';
  const bottomRatio = isVertical
    ? merged.bottomRatio9x16
    : merged.bottomRatioDefault;

  const maxCharsPerLine =
    merged.maxCharsPerLineByRatio?.[aspectRatio] ??
    merged.maxCharsPerLineByRatio?.[SUBTITLE_DEFAULTS.defaultAspectRatio] ??
    SUBTITLE_DEFAULTS.sync.defaultMaxCharsPerLine;

  const normalizedPlan = normalizePlanKey(plan);
  const isFreeTrialDefault =
    normalizedPlan === normalizePlanKey(SUBTITLE_DEFAULTS.defaultPlan) &&
    effectivePresetKey === defaultPreset &&
    !hasVariant;

  const finalEffectStyle = isFreeTrialDefault
    ? SUBTITLE_DEFAULTS.freeTrialEffectStyle
    : merged.effectStyle;

  return {
    styleKey: effectivePresetKey,
    variantKey,
    aspectRatio,
    resolution,
    style: {
      effectStyle: finalEffectStyle,
      style: finalEffectStyle,
      fontFamily: merged.fontFamily,
      fontWeight: merged.fontWeight,
      fontFile: merged.fontFile,
      rgba: merged.rgba,
      outlineRgba: merged.outlineRgba,
      boxRgba: merged.boxRgba,
      showBox: merged.showBox,
      fontScale: merged.fontScale,
      bottomRatio9x16: merged.bottomRatio9x16,
      bottomRatioDefault: merged.bottomRatioDefault,
      maxLineWidthRatio: merged.maxLineWidthRatio,
      lineGapScale: merged.lineGapScale,
      bottomRatio
    },
    sync: {
      enabledByDefault: SUBTITLE_DEFAULTS.sync.enabledByDefault,
      stripVoiceTags: SUBTITLE_DEFAULTS.sync.stripVoiceTags,
      maxCharsPerLineByRatio: merged.maxCharsPerLineByRatio,
      maxLinesPerCue: SUBTITLE_DEFAULTS.sync.maxLinesPerCue,
      maxWordsPerCueByPreset: buildMaxWordsPerCueByPreset(),
      minCueDurationSec: SUBTITLE_DEFAULTS.sync.minCueDurationSec,
      maxCueDurationSec: SUBTITLE_DEFAULTS.sync.maxCueDurationSec,
      gapMergeThresholdSec: SUBTITLE_DEFAULTS.sync.gapMergeThresholdSec,
      maxCharsPerLine,
      maxWordsPerCue: merged.maxWordsPerCue
    },
    videoMeta: {
      enabled: true,
      mode: isFreeTrialDefault
        ? SUBTITLE_DEFAULTS.videoModes.static
        : SUBTITLE_DEFAULTS.videoModes.presetStyled,
      effectStyle: finalEffectStyle,
      styleKey: effectivePresetKey,
      variantKey
    }
  };
}

function getPresetSubtitleStyle(
  rawPreset = SUBTITLE_DEFAULTS.defaultPreset,
  rawVariant = null
) {
  const resolved = resolveSubtitleStyle({
    preset: rawPreset,
    presetVariant: rawVariant
  });
  return resolved.style;
}

module.exports = {
  DEFAULT_SUBTITLE_STYLE,
  SUBTITLE_STYLE_CATALOG,
  resolveSubtitleStyle,
  getPresetSubtitleStyle,
  default: getPresetSubtitleStyle
};
