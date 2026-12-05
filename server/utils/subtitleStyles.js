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

const PRESET_SUBTITLE_OPTIONS = {
  default: [
    {
      id: 'standard_clean',
      label: { en: 'Standard Clean', es: 'Estándar Limpio' },
      description: {
        en: 'Crisp sans-serif captions with dark outline for clear legibility.',
        es: 'Subtítulos sans-serif nítidos con borde oscuro para máxima lectura.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 246, 242, 255],
      outlineRgba: [10, 10, 12, 240],
      boxRgba: [10, 10, 12, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'boxed_contrast',
      label: { en: 'Soft Box Contrast', es: 'Caja Suave de Contraste' },
      description: {
        en: 'Semi-transparent backing pill that keeps text readable over busy scenes.',
        es: 'Fondo semitransparente que mantiene la lectura sobre escenas cargadas.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 220],
      boxRgba: [15, 23, 42, 185],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'warm_accent',
      label: { en: 'Warm Highlight', es: 'Resalte Cálido' },
      description: {
        en: 'Warm amber-tinted captions with subtle shadow for friendly pacing.',
        es: 'Tono ámbar cálido con sombra suave para un ritmo cercano.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 237, 213, 255],
      outlineRgba: [24, 16, 10, 245],
      boxRgba: [24, 16, 10, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  cinematic: [
    {
      id: 'cinema_widescreen',
      label: { en: 'Cinema Subtitle', es: 'Subtítulo de Cine' },
      description: {
        en: 'Refined wide-spacing captions with deep shadow for film framing.',
        es: 'Subtítulos sobrios con sombra profunda para encuadre cinematográfico.'
      },
      fontFamily: 'Inter',
      fontWeight: '500',
      rgba: [244, 241, 234, 255],
      outlineRgba: [8, 8, 12, 245],
      boxRgba: [8, 8, 12, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'cinema_gold',
      label: { en: 'Golden Hour Tint', es: 'Tono Hora Dorada' },
      description: {
        en: 'Warm champagne lettering tailored to dramatic and golden-hour scenes.',
        es: 'Tipografía champaña cálida pensada para escenas dramáticas o doradas.'
      },
      fontFamily: 'Georgia',
      fontWeight: '600',
      rgba: [254, 243, 199, 255],
      outlineRgba: [12, 10, 8, 245],
      boxRgba: [12, 10, 8, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'cinema_strip',
      label: { en: 'Letterbox Bar', es: 'Banda Cinematográfica' },
      description: {
        en: 'Subtle dark bar behind text for high-contrast dramatic moments.',
        es: 'Franja oscura sutil tras el texto para momentos dramáticos de alto contraste.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [5, 5, 8, 240],
      boxRgba: [10, 10, 14, 175],
      showBox: true,
      bottomRatio9x16: 0.86,
      bottomRatioDefault: 0.9
    }
  ],
  educational: [
    {
      id: 'edu_clarity',
      label: { en: 'Clarity Pill', es: 'Claridad Didáctica' },
      description: {
        en: 'High-contrast card style ideal for step-by-step explanations.',
        es: 'Tarjeta de alto contraste ideal para explicaciones paso a paso.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 220],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
      bottomRatio9x16: 0.83,
      bottomRatioDefault: 0.87
    },
    {
      id: 'edu_clean',
      label: { en: 'Clean Explainer', es: 'Explicador Limpio' },
      description: {
        en: 'Unboxed crisp white text with strong outline for diagrams and notes.',
        es: 'Texto blanco limpio sin caja con borde firme para esquemas y notas.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'edu_keypoint',
      label: { en: 'Key Point Cyan', es: 'Dato Clave Cian' },
      description: {
        en: 'Bright cyan-tinted highlight to make key definitions stand out.',
        es: 'Resalte cian luminoso para destacar definiciones y conceptos clave.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [224, 242, 254, 255],
      outlineRgba: [12, 24, 42, 245],
      boxRgba: [12, 24, 42, 165],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  storytelling: [
    {
      id: 'story_series',
      label: { en: 'Series Narrative', es: 'Narrativa de Serie' },
      description: {
        en: 'Balanced story captions with atmospheric depth and easy pacing.',
        es: 'Subtítulos narrativos equilibrados con profundidad y lectura fluida.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 246, 242, 255],
      outlineRgba: [12, 12, 16, 245],
      boxRgba: [12, 12, 16, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'story_chapter',
      label: { en: 'Chapter Serif', es: 'Capítulo Editorial' },
      description: {
        en: 'Classic serif tone suited to tales, fables, and chronological arcs.',
        es: 'Tono editorial clásico ideal para relatos, fábulas y arcos cronológicos.'
      },
      fontFamily: 'Georgia',
      fontWeight: '600',
      rgba: [250, 245, 235, 255],
      outlineRgba: [15, 12, 10, 245],
      boxRgba: [15, 12, 10, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'story_badge',
      label: { en: 'Story Card', es: 'Tarjeta de Relato' },
      description: {
        en: 'Dark translucent box that anchors dialogue over rich visuals.',
        es: 'Caja oscura translúcida que ancla el diálogo sobre escenas densas.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [10, 10, 14, 230],
      boxRgba: [10, 10, 14, 180],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  animated_entertainment: [
    {
      id: 'anim_pop',
      label: { en: 'Toon Pop', es: 'Pop Animado' },
      description: {
        en: 'Bold expressive captions built for lively characters and fast beats.',
        es: 'Subtítulos expresivos y firmes para personajes ágiles y ritmo vivo.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
      bottomRatio9x16: 0.82,
      bottomRatioDefault: 0.86
    },
    {
      id: 'anim_gold_pop',
      label: { en: 'Spotlight Gold', es: 'Destello Dorado' },
      description: {
        en: 'Vibrant gold text with heavy dark stroke for energetic moments.',
        es: 'Texto dorado vibrante con borde oscuro marcado para escenas dinámicas.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [253, 224, 71, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
      bottomRatio9x16: 0.82,
      bottomRatioDefault: 0.86
    },
    {
      id: 'anim_pill',
      label: { en: 'Toon Bubble', es: 'Burbuja Visual' },
      description: {
        en: 'Rounded dark pill background so captions stay punchy on any art style.',
        es: 'Fondo redondeado oscuro para mantener la lectura ágil en cualquier arte.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 240],
      boxRgba: [24, 24, 36, 195],
      showBox: true,
      bottomRatio9x16: 0.83,
      bottomRatioDefault: 0.87
    }
  ],
  viral_social: [
    {
      id: 'viral_punch',
      label: { en: 'High-Retention Bold', es: 'Impacto Viral' },
      description: {
        en: 'Heavy bold captions designed for quick scanning in short vertical feeds.',
        es: 'Tipografía gruesa pensada para lectura rápida en formato vertical corto.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [255, 255, 255, 255],
      outlineRgba: [9, 9, 11, 255],
      boxRgba: [9, 9, 11, 0],
      showBox: false,
      bottomRatio9x16: 0.8,
      bottomRatioDefault: 0.85
    },
    {
      id: 'viral_yellow',
      label: { en: 'Hook Yellow', es: 'Gancho Amarillo' },
      description: {
        en: 'High-energy yellow emphasis to grab attention in the first seconds.',
        es: 'Énfasis amarillo de alta energía para capturar atención al instante.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [250, 204, 21, 255],
      outlineRgba: [9, 9, 11, 255],
      boxRgba: [9, 9, 11, 0],
      showBox: false,
      bottomRatio9x16: 0.8,
      bottomRatioDefault: 0.85
    },
    {
      id: 'viral_box',
      label: { en: 'Short-Form Pill', es: 'Cápsula Dinámica' },
      description: {
        en: 'Compact dark badge behind bold text for rapid visual cuts.',
        es: 'Bloque oscuro compacto tras el texto para cortes visuales rápidos.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [255, 255, 255, 255],
      outlineRgba: [9, 9, 11, 245],
      boxRgba: [249, 115, 22, 190],
      showBox: true,
      bottomRatio9x16: 0.81,
      bottomRatioDefault: 0.86
    }
  ],
  motivational: [
    {
      id: 'mot_rise',
      label: { en: 'Ascent Clean', es: 'Impulso Limpio' },
      description: {
        en: 'Uplifting, clear captions with strong presence for inspiring messages.',
        es: 'Subtítulos claros y firmes para mensajes de impulso e inspiración.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 251, 235, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'mot_warm_gold',
      label: { en: 'Inspire Gold', es: 'Dorado Inspirador' },
      description: {
        en: 'Warm gold highlight that pairs naturally with reflective or rising arcs.',
        es: 'Resalte dorado cálido ideal para arcos ascendentes o reflexivos.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [253, 230, 138, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'mot_card',
      label: { en: 'Key Quote Box', es: 'Frase Destacada' },
      description: {
        en: 'Subtle dark frame so standout quotes read with calm authority.',
        es: 'Marco oscuro sutil para que las frases clave destaquen con calma.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 180],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  tech_futuristic: [
    {
      id: 'tech_grid',
      label: { en: 'Cyber Crisp', es: 'Tecno Nítido' },
      description: {
        en: 'Sharp modern captions suited to AI, product breakdowns, and tech.',
        es: 'Subtítulos modernos y precisos para IA, producto y tecnología.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [240, 249, 255, 255],
      outlineRgba: [8, 15, 30, 245],
      boxRgba: [8, 15, 30, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'tech_neon',
      label: { en: 'Neon Cyan', es: 'Neón Cian' },
      description: {
        en: 'Electric cyan accent for futuristic and digital-first visuals.',
        es: 'Acento cian eléctrico para visuales futuristas y digitales.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [103, 232, 249, 255],
      outlineRgba: [8, 15, 30, 250],
      boxRgba: [8, 15, 30, 175],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'tech_hud',
      label: { en: 'HUD Panel', es: 'Panel Digital' },
      description: {
        en: 'Dark slate box with crisp white text for clean technical clarity.',
        es: 'Caja azul oscuro con texto blanco para claridad técnica limpia.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  travel_nature: [
    {
      id: 'travel_doc',
      label: { en: 'Field Documentary', es: 'Documental de Campo' },
      description: {
        en: 'Unobtrusive captions that let landscapes and nature breathe.',
        es: 'Subtítulos discretos que dejan respirar paisajes y naturaleza.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [12, 18, 16, 245],
      boxRgba: [12, 18, 16, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'travel_earth',
      label: { en: 'Earth Mist', es: 'Tono Natural' },
      description: {
        en: 'Soft natural tone suited to travel diaries and outdoor exploration.',
        es: 'Tono natural suave pensado para diarios de viaje y exploración.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [236, 253, 245, 255],
      outlineRgba: [12, 24, 20, 245],
      boxRgba: [12, 24, 20, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'travel_bar',
      label: { en: 'Scenic Pill', es: 'Banda Escénica' },
      description: {
        en: 'Light translucent backing for bright skies, snow, or sunlit scenes.',
        es: 'Respaldo discreto para escenas luminosas, cielo abierto o paisajes.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 235],
      boxRgba: [15, 23, 42, 170],
      showBox: true,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    }
  ],
  corporate_pro: [
    {
      id: 'corp_executive',
      label: { en: 'Executive Clean', es: 'Ejecutivo Limpio' },
      description: {
        en: 'Polished, formal typography for business updates and training.',
        es: 'Tipografía formal y cuidada para presentaciones y capacitación.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 240],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'corp_bar',
      label: { en: 'Corporate Bar', es: 'Franja Corporativa' },
      description: {
        en: 'Structured dark bar for high readability in corporate presentations.',
        es: 'Franja oscura estructurada para alta legibilidad corporativa.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'corp_subtle',
      label: { en: 'Minimal Slate', es: 'Pizarra Sobria' },
      description: {
        en: 'Understated slate-white text for calm, authoritative delivery.',
        es: 'Texto sobrio y equilibrado para un tono profesional sereno.'
      },
      fontFamily: 'Inter',
      fontWeight: '500',
      rgba: [226, 232, 240, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  horror_mystery: [
    {
      id: 'horror_shadow',
      label: { en: 'Shadow Whisper', es: 'Susurro en Sombra' },
      description: {
        en: 'Moody low-key captions built for suspense and dark mysteries.',
        es: 'Subtítulos sobrios en penumbra ideales para suspenso y misterio.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [226, 232, 240, 255],
      outlineRgba: [5, 5, 8, 255],
      boxRgba: [5, 5, 8, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'horror_crimson',
      label: { en: 'Crimson Clue', es: 'Pista Carmesí' },
      description: {
        en: 'Muted crimson accent for eerie twists and tension beats.',
        es: 'Acento carmesí discreto para giros inquietantes y tensión.'
      },
      fontFamily: 'Georgia',
      fontWeight: '700',
      rgba: [254, 202, 202, 255],
      outlineRgba: [10, 5, 8, 255],
      boxRgba: [10, 5, 8, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'horror_dossier',
      label: { en: 'Case File Box', es: 'Expediente Oscuro' },
      description: {
        en: 'Dense dark backing for true-crime and mystery storytelling.',
        es: 'Fondo oscuro denso para relatos de misterio e investigación.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [248, 250, 252, 255],
      outlineRgba: [5, 5, 8, 250],
      boxRgba: [10, 10, 14, 205],
      showBox: true,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    }
  ],
  humor_comedy: [
    {
      id: 'comedy_punch',
      label: { en: 'Punchline Bold', es: 'Remate Rápido' },
      description: {
        en: 'Snappy, expressive text timed for jokes and comedic reactions.',
        es: 'Texto ágil y expresivo pensado para remates y reacciones cómicas.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
      bottomRatio9x16: 0.81,
      bottomRatioDefault: 0.86
    },
    {
      id: 'comedy_yellow',
      label: { en: 'Comedy Yellow', es: 'Amarillo Cómico' },
      description: {
        en: 'Bright comedic yellow for punchlines and playful remarks.',
        es: 'Amarillo vivo para remates humorísticos y comentarios ágiles.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [250, 204, 21, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
      bottomRatio9x16: 0.81,
      bottomRatioDefault: 0.86
    },
    {
      id: 'comedy_tag',
      label: { en: 'Sketch Pill', es: 'Viñeta de Humor' },
      description: {
        en: 'Playful pill box that pops clearly on comedy sketches.',
        es: 'Cápsula llamativa que resalta con claridad en sketches de humor.'
      },
      fontFamily: 'Inter',
      fontWeight: '800',
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 245],
      boxRgba: [217, 119, 6, 190],
      showBox: true,
      bottomRatio9x16: 0.82,
      bottomRatioDefault: 0.86
    }
  ],
  biographies: [
    {
      id: 'bio_archive',
      label: { en: 'Archival Serif', es: 'Archivo Editorial' },
      description: {
        en: 'Classic serif captions suited to life stories and historical arcs.',
        es: 'Tipografía serif clásica ideal para biografías e historias de vida.'
      },
      fontFamily: 'Georgia',
      fontWeight: '600',
      rgba: [250, 245, 235, 255],
      outlineRgba: [15, 14, 12, 245],
      boxRgba: [15, 14, 12, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'bio_clean',
      label: { en: 'Portrait Clean', es: 'Retrato Claro' },
      description: {
        en: 'Clean neutral captions for human-centered timelines and profiles.',
        es: 'Subtítulos claros y neutrales para cronologías y perfiles humanos.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'bio_note',
      label: { en: 'Timeline Box', es: 'Ficha Histórica' },
      description: {
        en: 'Subtle backing box for dates, milestones, and turning points.',
        es: 'Caja discreta para fechas, hitos y momentos decisivos.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 251, 235, 255],
      outlineRgba: [15, 23, 42, 235],
      boxRgba: [15, 23, 42, 185],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  finance_business: [
    {
      id: 'fin_brief',
      label: { en: 'Market Crisp', es: 'Análisis Claro' },
      description: {
        en: 'Sharp, trustworthy captions for finance, metrics, and business.',
        es: 'Subtítulos precisos y confiables para finanzas, datos y negocios.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'fin_emerald',
      label: { en: 'Growth Accent', es: 'Acento de Crecimiento' },
      description: {
        en: 'Fresh mint-white highlight suited to strategy and wealth breakdowns.',
        es: 'Resalte claro y firme ideal para estrategia y análisis financiero.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [209, 250, 229, 255],
      outlineRgba: [6, 24, 20, 245],
      boxRgba: [6, 24, 20, 175],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'fin_card',
      label: { en: 'Metric Pill', es: 'Bloque de Métrica' },
      description: {
        en: 'High-contrast dark pill so numbers and takeaways stay legible.',
        es: 'Bloque oscuro de alto contraste para que cifras y conclusiones destaquen.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  reviews_comparisons: [
    {
      id: 'rev_verdict',
      label: { en: 'Verdict Clean', es: 'Veredicto Claro' },
      description: {
        en: 'Balanced, direct captions for honest reviews and side-by-side tests.',
        es: 'Subtítulos directos y equilibrados para reseñas y comparativas.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'rev_vs_box',
      label: { en: 'Comparison Pill', es: 'Etiqueta Comparativa' },
      description: {
        en: 'Structured dark pill that separates pros, cons, and model names.',
        es: 'Etiqueta oscura estructurada para distinguir pros, contras y modelos.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    },
    {
      id: 'rev_amber',
      label: { en: 'Pick Highlight', es: 'Selección Destacada' },
      description: {
        en: 'Warm amber tint to spotlight winners and top recommendations.',
        es: 'Tono ámbar cálido para resaltar ganadoras y recomendaciones.'
      },
      fontFamily: 'Inter',
      fontWeight: '700',
      rgba: [254, 243, 199, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.84,
      bottomRatioDefault: 0.88
    }
  ],
  minimalist: [
    {
      id: 'min_whisper',
      label: { en: 'Quiet Minimal', es: 'Mínimo Sereno' },
      description: {
        en: 'Calm, understated captions with generous breathing room.',
        es: 'Subtítulos sobrios y calmados con respiro visual limpio.'
      },
      fontFamily: 'Inter',
      fontWeight: '500',
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'min_fine',
      label: { en: 'Fine Editorial', es: 'Editorial Sutil' },
      description: {
        en: 'Refined serif option for quiet, contemplative moments.',
        es: 'Opción serif sutil para momentos tranquilos y reflexivos.'
      },
      fontFamily: 'Georgia',
      fontWeight: '500',
      rgba: [241, 245, 249, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    },
    {
      id: 'min_soft_pill',
      label: { en: 'Soft Pill', es: 'Cápsula Suave' },
      description: {
        en: 'Gentle low-opacity backing over uncluttered scenes.',
        es: 'Respaldo de baja opacidad sobre escenas limpias y despejadas.'
      },
      fontFamily: 'Inter',
      fontWeight: '600',
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 215],
      boxRgba: [15, 23, 42, 145],
      showBox: true,
      bottomRatio9x16: 0.85,
      bottomRatioDefault: 0.89
    }
  ]
};

function getSubtitleOptionsForPreset(rawPreset = SUBTITLE_DEFAULTS.defaultPreset) {
  const resolvedKey = resolvePresetToken(rawPreset);
  const effectiveKey =
    resolvedKey && PRESET_SUBTITLE_OPTIONS[resolvedKey]
      ? resolvedKey
      : SUBTITLE_DEFAULTS.defaultPreset;
  return PRESET_SUBTITLE_OPTIONS[effectiveKey] || PRESET_SUBTITLE_OPTIONS.default;
}

module.exports = {
  DEFAULT_SUBTITLE_STYLE,
  SUBTITLE_STYLE_CATALOG,
  PRESET_SUBTITLE_OPTIONS,
  getSubtitleOptionsForPreset,
  resolveSubtitleStyle,
  getPresetSubtitleStyle,
  default: getPresetSubtitleStyle
};
