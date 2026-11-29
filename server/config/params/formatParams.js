// server/config/params/formatParams.js
const { GLOBALS, RENDER_DEFAULTS, PLAN_POLICIES } = require('../globals');

const FORMAT_DEFAULTS = {
  defaultAspectRatio:
    GLOBALS?.FORMAT_DEFAULTS?.defaultAspectRatio ||
    RENDER_DEFAULTS?.defaultAspectRatio ||
    PLAN_POLICIES?.free_trial?.defaultAspectRatio ||
    '16:9',
  defaultResolution:
    GLOBALS?.FORMAT_DEFAULTS?.defaultResolution ||
    RENDER_DEFAULTS?.defaultResolution ||
    '720p'
};

const BASE_FORMAT_CATALOG = {
  '16:9': {
    key: '16:9',
    label: 'Landscape (16:9)',
    orientation: 'landscape',
    resolutions: {
      '720p': { width: 1280, height: 720 },
      '1080p': { width: 1920, height: 1080 }
    },
    defaultResolution: '720p',
    promptFraming:
      'Wide horizontal 16:9 composition, cinematic widescreen framing, balanced rule-of-thirds layout, generous lateral environmental depth, avoid tight vertical portrait cropping.',
    safeZones: {
      topMarginRatio: 0.08,
      bottomMarginRatio: 0.12,
      subtitleBottomRatio: 0.88,
      subtitleMaxWidthRatio: 0.82
    }
  },
  '9:16': {
    key: '9:16',
    label: 'Vertical (9:16)',
    orientation: 'portrait',
    resolutions: {
      '720p': { width: 720, height: 1280 },
      '1080p': { width: 1080, height: 1920 }
    },
    defaultResolution: '720p',
    promptFraming:
      'Vertical 9:16 mobile framing, primary subject centered with comfortable headroom at top and clean breathing room at bottom for captions and UI.',
    safeZones: {
      topMarginRatio: 0.12,
      bottomMarginRatio: 0.2,
      subtitleBottomRatio: 0.84,
      subtitleMaxWidthRatio: 0.84
    }
  },
  '1:1': {
    key: '1:1',
    label: 'Square (1:1)',
    orientation: 'square',
    resolutions: {
      '720p': { width: 720, height: 720 },
      '1080p': { width: 1080, height: 1080 }
    },
    defaultResolution: '720p',
    promptFraming:
      'Balanced 1:1 square composition, clear central focal point, clean framing with balanced margins on all sides.',
    safeZones: {
      topMarginRatio: 0.1,
      bottomMarginRatio: 0.14,
      subtitleBottomRatio: 0.86,
      subtitleMaxWidthRatio: 0.84
    }
  }
};

function mergeFormatCatalog(baseCatalog, globalCatalog) {
  if (!globalCatalog || typeof globalCatalog !== 'object') {
    return baseCatalog;
  }

  const merged = { ...baseCatalog };
  for (const [ratioKey, entry] of Object.entries(globalCatalog)) {
    if (!entry || typeof entry !== 'object') continue;
    const current = merged[ratioKey] || {};
    merged[ratioKey] = {
      ...current,
      ...entry,
      resolutions: {
        ...(current.resolutions || {}),
        ...(entry.resolutions || {})
      },
      safeZones: {
        ...(current.safeZones || {}),
        ...(entry.safeZones || {})
      }
    };
  }
  return merged;
}

const FORMAT_CATALOG = mergeFormatCatalog(
  BASE_FORMAT_CATALOG,
  GLOBALS?.FORMAT_CATALOG
);

function resolveFormatParams({
  aspectRatio = FORMAT_DEFAULTS.defaultAspectRatio,
  resolution = FORMAT_DEFAULTS.defaultResolution,
  overrides = {}
} = {}) {
  const fallbackRatio = Object.prototype.hasOwnProperty.call(
    FORMAT_CATALOG,
    FORMAT_DEFAULTS.defaultAspectRatio
  )
    ? FORMAT_DEFAULTS.defaultAspectRatio
    : Object.keys(FORMAT_CATALOG)[0] || '16:9';

  const ratioKey =
    typeof aspectRatio === 'string' &&
    Object.prototype.hasOwnProperty.call(FORMAT_CATALOG, aspectRatio)
      ? aspectRatio
      : fallbackRatio;

  const base = FORMAT_CATALOG[ratioKey];
  const resolutions = base.resolutions || {};
  const fallbackRes =
    base.defaultResolution &&
    Object.prototype.hasOwnProperty.call(resolutions, base.defaultResolution)
      ? base.defaultResolution
      : Object.keys(resolutions)[0] || FORMAT_DEFAULTS.defaultResolution;

  const resKey =
    typeof resolution === 'string' &&
    Object.prototype.hasOwnProperty.call(resolutions, resolution)
      ? resolution
      : fallbackRes;

  const dims = resolutions[resKey] || { width: 1280, height: 720 };
  const ratioOverride =
    overrides &&
    typeof overrides === 'object' &&
    overrides[ratioKey] &&
    typeof overrides[ratioKey] === 'object'
      ? overrides[ratioKey]
      : overrides && typeof overrides === 'object'
        ? overrides
        : {};

  return {
    ...base,
    ...ratioOverride,
    safeZones: {
      ...(base.safeZones || {}),
      ...(ratioOverride.safeZones || {})
    },
    aspectRatio: ratioKey,
    resolution: resKey,
    width: ratioOverride.width ?? dims.width,
    height: ratioOverride.height ?? dims.height
  };
}

module.exports = {
  FORMAT_CATALOG,
  resolveFormatParams
};
