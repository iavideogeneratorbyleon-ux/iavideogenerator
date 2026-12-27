// server/config/params/presetParams.js
const {
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PRESET_DEFAULTS,
  resolvePresetKey
} = require('../globals');
const studioLiteNarrativePresets = require('../studioLiteNarrativePresets.json');

function getAllowedPresetsForProduct(allowedPresets, product) {
  if (product !== 'studio_lite') {
    return allowedPresets === 'all'
      ? Object.keys(PRESETS).filter((key) => !PRESETS[key].studioLiteOnly)
      : allowedPresets;
  }
  if (!Array.isArray(allowedPresets)) return allowedPresets;
  const supported = Object.values(studioLiteNarrativePresets).flat().filter(
    (key) => Object.hasOwn(PRESETS, key) && PRESETS[key].enabled !== false
  );
  return [...new Set([...allowedPresets, ...supported])];
}

function normalizeVariantToken(rawVariant) {
  if (!rawVariant || typeof rawVariant !== 'string') return null;
  const cleaned = rawVariant
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || null;
}

function isVariantCompatibleWithPreset(variantDef, presetKey) {
  if (!presetKey || !variantDef) return true;

  const normalizedTargetPreset = resolvePresetKey(presetKey);
  const variantBase = variantDef.basePreset
    ? resolvePresetKey(variantDef.basePreset)
    : null;

  if (variantBase && variantBase === normalizedTargetPreset) {
    return true;
  }

  const variantCategory = variantDef.category
    ? String(variantDef.category).trim().toLowerCase()
    : null;

  if (!variantCategory) {
    return !variantBase;
  }

  const categoriesForTargetPreset = Object.values(PRESET_CATEGORIES || {})
    .filter((cat) => resolvePresetKey(cat?.basePreset) === normalizedTargetPreset)
    .map((cat) => String(cat?.key || '').trim().toLowerCase());

  return categoriesForTargetPreset.includes(variantCategory);
}

function resolvePresetVariant(rawVariant, presetKey = null) {
  const token = normalizeVariantToken(rawVariant);
  if (!token || !PRESET_VARIANTS || typeof PRESET_VARIANTS !== 'object') {
    return { variantKey: null, variantConfig: null };
  }

  const direct =
    PRESET_VARIANTS[token] || PRESET_VARIANTS[token.replace(/-/g, '_')];
  if (!direct) {
    return { variantKey: null, variantConfig: null };
  }

  if (presetKey && !isVariantCompatibleWithPreset(direct, presetKey)) {
    return { variantKey: null, variantConfig: null };
  }

  const variantBase = direct.basePreset
    ? resolvePresetKey(direct.basePreset)
    : null;

  return {
    variantKey: direct.key || token,
    variantConfig: {
      ...direct,
      key: direct.key || token,
      basePreset: variantBase || presetKey || PRESET_DEFAULTS.defaultPresetKey
    }
  };
}

function getPresetVoiceBundle(presetKey) {
  const key = resolvePresetKey(presetKey);
  const entry = PRESETS[key] || PRESETS.default;

  return {
    settings: { ...(entry.voiceSettings || {}) },
    modifiers: { ...(entry.voiceModifiers || {}) },
    tags: { ...(entry.voiceTags || {}) }
  };
}

function resolvePresetParams(
  rawPreset = PRESET_DEFAULTS.defaultPresetKey,
  overrides = {},
  rawVariant = null
) {
  const key = resolvePresetKey(rawPreset);
  const base = PRESETS[key] || PRESETS.default;
  const custom =
    overrides && typeof overrides === 'object' && overrides[key]
      ? overrides[key]
      : {};
  const { variantKey, variantConfig } = resolvePresetVariant(rawVariant, key);

  return {
    ...base,
    ...custom,
    key,
    presetVariant: variantKey,
    variantConfig,
    scriptDirective: {
      ...(base.scriptDirective || {}),
      ...(custom.scriptDirective || {})
    },
    voice: {
      ...getPresetVoiceBundle(key),
      ...(custom.voice || {}),
      settings: {
        ...(base.voiceSettings || {}),
        ...(custom.voice?.settings || {})
      },
      modifiers: {
        ...(base.voiceModifiers || {}),
        ...(custom.voice?.modifiers || {})
      },
      tags: {
        ...(base.voiceTags || {}),
        ...(custom.voice?.tags || {})
      }
    },
    visualDirective: {
      ...(base.visualDirective || {}),
      ...(variantConfig?.visualStyle
        ? { preferredVisualStyle: variantConfig.visualStyle }
        : {}),
      ...(custom.visualDirective || {})
    },
    renderDirective: {
      ...(base.renderDirective || {}),
      ...(variantConfig?.motion
        ? { cameraMotion: variantConfig.motion }
        : {}),
      ...(custom.renderDirective || {})
    },
    musicDirective: {
      ...(base.musicDirective || {}),
      ...(custom.musicDirective || {})
    }
  };
}

module.exports = {
  PRESETS,
  PRESET_VARIANTS,
  normalizeVariantToken,
  resolvePresetVariant,
  getPresetVoiceBundle,
  getAllowedPresetsForProduct,
  resolvePresetKey,
  resolvePresetParams
};
