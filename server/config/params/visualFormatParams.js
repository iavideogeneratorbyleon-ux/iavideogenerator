// server/config/params/visualFormatParams.js
const {
  GLOBALS,
  VISUAL_FORMAT_DEFAULTS: GLOBAL_VISUAL_DEFAULTS,
  VISUAL_STYLES,
  VISUAL_STYLE_ALIASES,
  ALL_MEDIA_MODES,
  MEDIA_MODE_ALIASES,
  RENDER_DEFAULTS,
  PRESET_VARIANTS,
  resolvePresetKey,
  resolvePresetVariant
} = require('../globals');
const { families, aliases } = require('../studioLiteVisualFormats.json');
const {
  normalizeKey,
  normalizeMediaMode: normalizeSharedMediaMode
} = require('../../utils/sharedHelpers');

const VISUAL_FORMAT_DEFAULTS = {
  defaultVisualStyle:
    GLOBAL_VISUAL_DEFAULTS?.defaultVisualStyle ||
    RENDER_DEFAULTS?.defaultVisualStyle ||
    'minimalist_flat',
  defaultMediaMode:
    GLOBAL_VISUAL_DEFAULTS?.defaultMediaMode ||
    RENDER_DEFAULTS?.defaultMediaMode ||
    'static_only',
  defaultSceneRole: GLOBAL_VISUAL_DEFAULTS?.defaultSceneRole || 'body',
  staticMediaType: GLOBAL_VISUAL_DEFAULTS?.staticMediaType || 'static_image',
  motionMediaType: GLOBAL_VISUAL_DEFAULTS?.motionMediaType || 'motion_image',
  videoClipMediaType: GLOBAL_VISUAL_DEFAULTS?.videoClipMediaType || 'video_clip'
};

const CANONICAL_MEDIA_MODE_DEFINITIONS = {
  static_only: {
    key: 'static_only',
    label: 'Static Images Only',
    sceneRoleMediaMap: {
      hook: VISUAL_FORMAT_DEFAULTS.staticMediaType,
      body: VISUAL_FORMAT_DEFAULTS.staticMediaType,
      cta: VISUAL_FORMAT_DEFAULTS.staticMediaType
    },
    defaultSceneMedia: VISUAL_FORMAT_DEFAULTS.staticMediaType,
    applyCameraZoomInRender: true
  },
  motion_image: {
    key: 'motion_image',
    label: 'Motion Images Only',
    sceneRoleMediaMap: {
      hook: VISUAL_FORMAT_DEFAULTS.motionMediaType,
      body: VISUAL_FORMAT_DEFAULTS.motionMediaType,
      cta: VISUAL_FORMAT_DEFAULTS.motionMediaType
    },
    defaultSceneMedia: VISUAL_FORMAT_DEFAULTS.motionMediaType,
    applyCameraZoomInRender: false
  },
  mixed: {
    key: 'mixed',
    label: 'Hybrid Media Mix',
    sceneRoleMediaMap: {
      hook: VISUAL_FORMAT_DEFAULTS.motionMediaType,
      body: VISUAL_FORMAT_DEFAULTS.staticMediaType,
      cta: VISUAL_FORMAT_DEFAULTS.motionMediaType
    },
    defaultSceneMedia: VISUAL_FORMAT_DEFAULTS.staticMediaType,
    applyCameraZoomInRender: 'by_scene_type'
  },
  short_video_clips: {
    key: 'short_video_clips',
    label: 'Short Video Clips Only',
    sceneRoleMediaMap: {
      hook: VISUAL_FORMAT_DEFAULTS.videoClipMediaType,
      body: VISUAL_FORMAT_DEFAULTS.videoClipMediaType,
      cta: VISUAL_FORMAT_DEFAULTS.videoClipMediaType
    },
    defaultSceneMedia: VISUAL_FORMAT_DEFAULTS.videoClipMediaType,
    applyCameraZoomInRender: false
  }
};

function buildVisualStyleCatalog(globalStyles = {}, globalOverrides = {}) {
  const catalog = {};
  for (const [key, entry] of Object.entries(globalStyles || {})) {
    if (!entry || typeof entry !== 'object') continue;
    catalog[key] = {
      key,
      ...entry
    };
  }
  if (globalOverrides && typeof globalOverrides === 'object') {
    for (const [key, entry] of Object.entries(globalOverrides)) {
      if (!entry || typeof entry !== 'object') continue;
      catalog[key] = {
        key,
        ...(catalog[key] || {}),
        ...entry
      };
    }
  }
  return catalog;
}

function buildVisualMediaModes(allowedModes = [], globalModes = {}) {
  const modeKeys = Array.from(
    new Set([
      ...(Array.isArray(allowedModes)
        ? allowedModes
        : Object.keys(CANONICAL_MEDIA_MODE_DEFINITIONS)),
      ...Object.keys(CANONICAL_MEDIA_MODE_DEFINITIONS),
      ...Object.keys(globalModes || {})
    ])
  );

  const modes = {};
  for (const key of modeKeys) {
    const canonical = CANONICAL_MEDIA_MODE_DEFINITIONS[key] || {
      key,
      label: key,
      sceneRoleMediaMap: {
        hook: VISUAL_FORMAT_DEFAULTS.staticMediaType,
        body: VISUAL_FORMAT_DEFAULTS.staticMediaType,
        cta: VISUAL_FORMAT_DEFAULTS.staticMediaType
      },
      defaultSceneMedia: VISUAL_FORMAT_DEFAULTS.staticMediaType,
      applyCameraZoomInRender: true
    };
    const gEntry = globalModes?.[key] || {};
    modes[key] = {
      ...canonical,
      ...gEntry,
      key,
      sceneRoleMediaMap: {
        ...(canonical.sceneRoleMediaMap || {}),
        ...(gEntry.sceneRoleMediaMap || {})
      }
    };
  }
  return modes;
}

const VISUAL_STYLE_CATALOG = buildVisualStyleCatalog(
  VISUAL_STYLES,
  GLOBALS?.VISUAL_STYLE_CATALOG
);

const VISUAL_MEDIA_MODES = buildVisualMediaModes(
  ALL_MEDIA_MODES,
  GLOBALS?.VISUAL_MEDIA_MODES
);

const STUDIO_LITE_VISUAL_FORMATS = Object.freeze(Object.entries(families).flatMap(
  ([family, styles]) => styles.map(key => Object.freeze({ key, family }))
));
const studioLiteStyleKeys = new Set(STUDIO_LITE_VISUAL_FORMATS.map(({ key }) => key));
const studioLiteInputAliases = { ...VISUAL_STYLE_ALIASES, '3d_render': '3d_render' };

function resolveStudioLiteVisualStyleKey(rawStyle) {
  const key = normalizeKey(rawStyle, studioLiteInputAliases, VISUAL_STYLE_CATALOG, null);
  const canonical = Object.hasOwn(aliases, key) ? aliases[key] : key;
  return studioLiteStyleKeys.has(canonical) ? canonical : null;
}

function getStudioLiteAllowedVisualStyles(policy) {
  const allowed = policy.allowedVisualStyles;
  return STUDIO_LITE_VISUAL_FORMATS.map(({ key }) => key).filter(
    key => VISUAL_STYLE_CATALOG[key] && VISUAL_STYLE_CATALOG[key].enabled !== false &&
      (allowed === 'all' || (Array.isArray(allowed) && allowed.includes(key)))
  );
}

function normalizeVisualStyleKey(
  rawStyle = VISUAL_FORMAT_DEFAULTS.defaultVisualStyle
) {
  const fallbackKey = Object.prototype.hasOwnProperty.call(
    VISUAL_STYLE_CATALOG,
    VISUAL_FORMAT_DEFAULTS.defaultVisualStyle
  )
    ? VISUAL_FORMAT_DEFAULTS.defaultVisualStyle
    : 'minimalist_flat';

  return normalizeKey(
    rawStyle,
    VISUAL_STYLE_ALIASES || {},
    VISUAL_STYLE_CATALOG,
    fallbackKey
  );
}

function normalizeVisualMediaModeKey(
  rawMode = VISUAL_FORMAT_DEFAULTS.defaultMediaMode
) {
  const fallbackKey = Object.prototype.hasOwnProperty.call(
    VISUAL_MEDIA_MODES,
    VISUAL_FORMAT_DEFAULTS.defaultMediaMode
  )
    ? VISUAL_FORMAT_DEFAULTS.defaultMediaMode
    : 'static_only';

  const cleaned = String(rawMode || '')
    .trim()
    .toLowerCase();

  if (cleaned === 'video_clip' && Object.prototype.hasOwnProperty.call(VISUAL_MEDIA_MODES, 'short_video_clips')) {
    return 'short_video_clips';
  }

  const normalized = normalizeSharedMediaMode(rawMode, fallbackKey);
  if (Object.prototype.hasOwnProperty.call(VISUAL_MEDIA_MODES, normalized)) {
    return normalized;
  }
  const aliasMatch = MEDIA_MODE_ALIASES?.[cleaned];
  if (
    aliasMatch &&
    Object.prototype.hasOwnProperty.call(VISUAL_MEDIA_MODES, aliasMatch)
  ) {
    return aliasMatch;
  }
  return fallbackKey;
}

function resolveVisualFormatParams({
  visualStyle = null,
  mediaMode = VISUAL_FORMAT_DEFAULTS.defaultMediaMode,
  preset = null,
  presetVariant = null,
  styleOverrides = {},
  modeOverrides = {}
} = {}) {
  const resolvedPresetKey = preset ? resolvePresetKey(preset) : null;
  const resolvedVariantKey =
    typeof resolvePresetVariant === 'function'
      ? resolvePresetVariant(presetVariant)
      : null;
  const variantDef =
    resolvedVariantKey && PRESET_VARIANTS?.[resolvedVariantKey]
      ? PRESET_VARIANTS[resolvedVariantKey]
      : null;

  const effectiveStyleInput =
    visualStyle ||
    variantDef?.visualStyle ||
    VISUAL_FORMAT_DEFAULTS.defaultVisualStyle;

  const styleKey = normalizeVisualStyleKey(effectiveStyleInput);
  const modeKey = normalizeVisualMediaModeKey(mediaMode);

  const baseStyle = VISUAL_STYLE_CATALOG[styleKey] || {};
  const baseMode = VISUAL_MEDIA_MODES[modeKey] || {};
  const modeOverrideEntry = modeOverrides?.[modeKey] || {};

  return {
    preset: resolvedPresetKey,
    presetVariant: resolvedVariantKey,
    style: {
      ...baseStyle,
      ...(styleOverrides?.[styleKey] || {})
    },
    mediaMode: {
      ...baseMode,
      ...modeOverrideEntry,
      sceneRoleMediaMap: {
        ...(baseMode.sceneRoleMediaMap || {}),
        ...(modeOverrideEntry.sceneRoleMediaMap || {})
      }
    }
  };
}

function resolveSceneMediaType(
  mediaModeConfig = {},
  sceneRole = VISUAL_FORMAT_DEFAULTS.defaultSceneRole,
  explicitSceneMedia = null
) {
  const staticType = VISUAL_FORMAT_DEFAULTS.staticMediaType;
  const motionType = VISUAL_FORMAT_DEFAULTS.motionMediaType;
  const clipType = VISUAL_FORMAT_DEFAULTS.videoClipMediaType;

  const modeKey =
    typeof mediaModeConfig === 'string'
      ? normalizeVisualMediaModeKey(mediaModeConfig)
      : normalizeVisualMediaModeKey(
          mediaModeConfig?.key || VISUAL_FORMAT_DEFAULTS.defaultMediaMode
        );

  const modeEntry =
    typeof mediaModeConfig === 'object' && mediaModeConfig !== null
      ? mediaModeConfig
      : VISUAL_MEDIA_MODES[modeKey] || {};

  if (modeKey === 'static_only') {
    return staticType;
  }

  const cleanedExplicit = String(explicitSceneMedia || '')
    .trim()
    .toLowerCase();
  const normalizedExplicit =
    cleanedExplicit === motionType ||
    cleanedExplicit === staticType ||
    cleanedExplicit === clipType
      ? cleanedExplicit
      : null;

  if (normalizedExplicit) {
    if (normalizedExplicit === motionType && modeKey === 'short_video_clips') {
      return clipType;
    }
    if (normalizedExplicit === clipType && modeKey === 'motion_image') {
      return motionType;
    }
    return normalizedExplicit;
  }

  const roleKey = normalizeKey(
    sceneRole,
    {},
    {},
    VISUAL_FORMAT_DEFAULTS.defaultSceneRole
  );
  const roleMap = modeEntry.sceneRoleMediaMap;
  if (roleMap && typeof roleMap === 'object') {
    return (
      roleMap[roleKey] ||
      roleMap[sceneRole] ||
      modeEntry.defaultSceneMedia ||
      staticType
    );
  }

  return modeEntry.defaultSceneMedia || staticType;
}

module.exports = {
  VISUAL_STYLE_ALIASES,
  VISUAL_STYLE_CATALOG,
  STUDIO_LITE_VISUAL_FORMATS,
  getStudioLiteAllowedVisualStyles,
  resolveStudioLiteVisualStyleKey,
  VISUAL_MEDIA_MODES,
  normalizeVisualStyleKey,
  normalizeVisualMediaModeKey,
  resolveVisualFormatParams,
  resolveSceneMediaType
};
