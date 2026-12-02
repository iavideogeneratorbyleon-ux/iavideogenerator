// server/config/params/formatParams.js
const {
  GLOBALS,
  FORMAT_DEFAULTS: GLOBAL_FORMAT_DEFAULTS,
  RESOLUTION_DIMENSIONS
} = require('../globals');
const { normalizeKey, getAspectDimensions } = require('../../utils/sharedHelpers');

const FORMAT_DEFAULTS = {
  defaultAspectRatio:
    GLOBAL_FORMAT_DEFAULTS?.defaultAspectRatio ||
    GLOBALS?.RENDER_DEFAULTS?.defaultAspectRatio ||
    '9:16',
  defaultResolution:
    GLOBAL_FORMAT_DEFAULTS?.defaultResolution ||
    GLOBALS?.RENDER_DEFAULTS?.defaultResolution ||
    '720p'
};

const FORMAT_METADATA = {
  '16:9': {
    key: '16:9',
    label: 'Landscape (16:9)',
    orientation: 'landscape',
    defaultResolution: FORMAT_DEFAULTS.defaultResolution,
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
    defaultResolution: FORMAT_DEFAULTS.defaultResolution,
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
    defaultResolution: FORMAT_DEFAULTS.defaultResolution,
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

function buildFormatCatalog(
  dimensionsMap = {},
  metadataMap = {},
  globalCatalog = {}
) {
  const keys = Array.from(
    new Set([
      ...Object.keys(metadataMap || {}),
      ...Object.keys(dimensionsMap || {}),
      ...Object.keys(globalCatalog || {})
    ])
  );

  const catalog = {};
  for (const ratioKey of keys) {
    const meta = metadataMap?.[ratioKey] || {};
    const dimsByRes = dimensionsMap?.[ratioKey] || {};
    const gEntry = globalCatalog?.[ratioKey] || {};

    catalog[ratioKey] = {
      key: ratioKey,
      label: gEntry.label || meta.label || ratioKey,
      orientation: gEntry.orientation || meta.orientation || 'portrait',
      resolutions: {
        ...dimsByRes,
        ...(gEntry.resolutions || {})
      },
      defaultResolution:
        gEntry.defaultResolution ||
        meta.defaultResolution ||
        FORMAT_DEFAULTS.defaultResolution,
      promptFraming: gEntry.promptFraming || meta.promptFraming || '',
      safeZones: {
        ...(meta.safeZones || {}),
        ...(gEntry.safeZones || {})
      }
    };
  }
  return catalog;
}

const FORMAT_CATALOG = buildFormatCatalog(
  RESOLUTION_DIMENSIONS,
  FORMAT_METADATA,
  GLOBALS?.FORMAT_CATALOG
);

function resolveFormatParams({
  aspectRatio = FORMAT_DEFAULTS.defaultAspectRatio,
  resolution = FORMAT_DEFAULTS.defaultResolution,
  overrides = {}
} = {}) {
  const fallbackRatio = FORMAT_CATALOG[FORMAT_DEFAULTS.defaultAspectRatio]
    ? FORMAT_DEFAULTS.defaultAspectRatio
    : Object.keys(FORMAT_CATALOG)[0] || '9:16';

  const ratioKey = normalizeKey(aspectRatio, {}, FORMAT_CATALOG, fallbackRatio);
  const base = FORMAT_CATALOG[ratioKey];
  const resolutions = base.resolutions || {};

  const fallbackRes =
    base.defaultResolution && resolutions[base.defaultResolution]
      ? base.defaultResolution
      : Object.keys(resolutions)[0] || FORMAT_DEFAULTS.defaultResolution;

  const resKey = normalizeKey(resolution, {}, resolutions, fallbackRes);
  const dims =
    resolutions[resKey] || getAspectDimensions(ratioKey, resKey);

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
