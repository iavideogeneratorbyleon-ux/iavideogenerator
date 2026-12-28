// services/renderService.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {
  readTimedWords, matchNarrationTiming, requireProductionEmphasis, highlightKeywordCues
} = require('../utils/subtitleTiming');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const {
  RENDER_DEFAULTS: GLOBAL_RENDER_DEFAULTS,
  FORMAT_DEFAULTS,
  SAFETY_LIMITS,
  PLAN_POLICIES,
  PRESETS,
  PRESET_VARIANTS,
  VISUAL_STYLES,
  resolvePresetKey: resolveGlobalPresetKey,
  resolvePresetVariant
} = require('../config/globals');
const {
  resolveSubtitleStyle,
  getPresetSubtitleStyle
} = require('../utils/subtitleStyles');
const {
  VISUAL_MEDIA_MODES,
  resolveSceneMediaType,
  normalizeVisualStyleKey,
  normalizeVisualMediaModeKey
} = require('../config/params/visualFormatParams');
const {
  clampNumber,
  normalizeMediaMode,
  isVideoClipMode,
  getAspectDimensions,
  ensurePayloadResolvedParams,
  resolvePlanPolicy
} = require('../utils/sharedHelpers');
const { renderWatermarkPng } = require('../utils/watermark');
const { buildBaseVideoFilter, CAMERA_MOTION_PROFILES } = require('../utils/cameraMotion');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const VIDEO_OUTPUT_DIR = path.join(PUBLIC_DIR, 'videos');
const TEMP_DIR = path.join(PUBLIC_DIR, 'temp_render');
const SFX_LIBRARY_DIR = path.join(PUBLIC_DIR, 'sfx');

[VIDEO_OUTPUT_DIR, TEMP_DIR, SFX_LIBRARY_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const DEFAULT_PLAN_POLICY = PLAN_POLICIES?.free_trial || {};
const SAFE_GLOBAL_RENDER =
  GLOBAL_RENDER_DEFAULTS && typeof GLOBAL_RENDER_DEFAULTS === 'object'
    ? GLOBAL_RENDER_DEFAULTS
    : {};

const RENDER_DEFAULTS = {
  defaultAspectRatio:
    FORMAT_DEFAULTS?.defaultAspectRatio ||
    DEFAULT_PLAN_POLICY.defaultAspectRatio ||
    '9:16',
  defaultResolutionFree: FORMAT_DEFAULTS?.defaultResolution || '720p',
  defaultResolutionPaid: '1080p',
  defaultAudioDurationSeconds: 5,
  audioBitrate: '192k',
  defaultSfxVolume: 0.25,
  minSfxVolume: 0.02,
  maxSfxVolume: 1.0,
  defaultSfxOffsetSeconds: 0,
  maxSubtitleWordsPerCue: 4,
  maxSubtitlePauseSeconds: 0.35,
  maxSubtitleLines: 3,
  maxSubtitleWordsPerLine: 6,
  safeZones: {
    topMarginRatio: 0.08,
    bottomMarginRatio: 0.12
  },
  watermark: {
    text: 'Power by Cempa.ai',
    position: 'top_right'
  },
  ...SAFE_GLOBAL_RENDER
};

const PRESET_CONFIGS = {
  netflix: {
    key: 'netflix',
    label: 'Netflix',
    motion: 'slow_zoom_in',
    eqFilter: 'eq=contrast=1.06:brightness=-0.02:saturation=0.95'
  },
  mr_beast: {
    key: 'mr_beast',
    label: 'Mr Beast',
    motion: 'punch_zoom_in',
    eqFilter: 'eq=contrast=1.12:brightness=0.02:saturation=1.22'
  },
  tiktok_viral: {
    key: 'tiktok_viral',
    label: 'TikTok Viral',
    motion: 'dynamic_pan',
    eqFilter: 'eq=contrast=1.08:brightness=0.01:saturation=1.15'
  },
  luxury: {
    key: 'luxury',
    label: 'Luxury',
    motion: 'smooth_drift',
    eqFilter: 'eq=contrast=1.05:brightness=-0.01:saturation=0.92'
  },
  luxury_brand: {
    key: 'luxury_brand',
    label: 'Luxury Brand',
    motion: 'smooth_drift',
    eqFilter: 'eq=contrast=1.05:brightness=-0.01:saturation=0.92'
  },
  tech: {
    key: 'tech',
    label: 'Tech',
    motion: 'clean_zoom_out',
    eqFilter: 'eq=contrast=1.09:brightness=0.0:saturation=1.05'
  },
  tech_modern: {
    key: 'tech_modern',
    label: 'Tech Modern',
    motion: 'clean_zoom_out',
    eqFilter: 'eq=contrast=1.09:brightness=0.0:saturation=1.05'
  },
  dark_mystery: {
    key: 'dark_mystery',
    label: 'Dark Mystery',
    motion: 'slow_zoom_in',
    eqFilter: 'eq=contrast=1.08:brightness=-0.03:saturation=0.9'
  },
  documentary: {
    key: 'documentary',
    label: 'Documentary',
    motion: 'slow_zoom_in',
    eqFilter: 'eq=contrast=1.05:brightness=-0.01:saturation=0.95'
  },
  cinematic: {
    key: 'cinematic',
    label: 'Cinematic',
    motion: 'smooth_drift',
    eqFilter: 'eq=contrast=1.08:brightness=-0.02:saturation=0.96'
  },
  educational: {
    key: 'educational',
    label: 'Educational',
    motion: 'clean_zoom_out',
    eqFilter: 'eq=contrast=1.05:brightness=0.01:saturation=1.04'
  },
  default: {
    key: 'default',
    label: 'Default',
    motion: 'slow_zoom_in',
    eqFilter: 'eq=contrast=1.03:brightness=0.0:saturation=1.04'
  }
};

function getVariantEntry(rawVariant) {
  if (!rawVariant || typeof resolvePresetVariant !== 'function') return null;
  const resolvedKey = resolvePresetVariant(rawVariant);
  if (!resolvedKey || !PRESET_VARIANTS?.[resolvedKey]) return null;
  return PRESET_VARIANTS[resolvedKey];
}

function resolveRenderPresetKey(rawPreset) {
  const baseKey = resolveGlobalPresetKey(rawPreset || 'default');
  if (PRESET_CONFIGS[baseKey]) return baseKey;

  const subtitleKey = PRESETS?.[baseKey]?.subtitlePresetKey;
  if (subtitleKey && PRESET_CONFIGS[subtitleKey]) {
    return subtitleKey;
  }

  return 'default';
}

function resolveSceneMediaTypeSafe(
  mediaModeConfig = {},
  sceneRole = 'body',
  explicitSceneMedia = null
) {
  const rawModeKey =
    typeof mediaModeConfig === 'string'
      ? mediaModeConfig
      : mediaModeConfig?.key ||
        mediaModeConfig?.mode ||
        DEFAULT_PLAN_POLICY.defaultMediaMode ||
        'static_only';
  const modeKey =
    typeof normalizeVisualMediaModeKey === 'function'
      ? normalizeVisualMediaModeKey(rawModeKey)
      : normalizeMediaMode(
          rawModeKey,
          DEFAULT_PLAN_POLICY.defaultMediaMode || 'static_only'
        );

  if (
    isVideoClipMode(rawModeKey) ||
    isVideoClipMode(modeKey) ||
    explicitSceneMedia === 'video_clip'
  ) {
    return 'video_clip';
  }

  if (typeof resolveSceneMediaType === 'function') {
    return resolveSceneMediaType(
      {
        ...(typeof mediaModeConfig === 'object' ? mediaModeConfig : {}),
        key: modeKey
      },
      sceneRole,
      explicitSceneMedia
    );
  }

  if (modeKey === 'static_only') return 'static_image';
  if (modeKey === 'motion_image') return 'motion_image';
  return mediaModeConfig?.defaultSceneMedia || 'static_image';
}

function resolveOptionalCanvasModule() {
  for (const modName of ['@napi-rs/canvas', 'canvas']) {
    try {
      const mod = require(modName);
      if (mod && typeof mod.createCanvas === 'function') {
        return { modName, mod };
      }
    } catch (_) {
      // Fallback a BITMAP_5X7 si no está instalada la librería
    }
  }
  return null;
}

const OPTIONAL_CANVAS = resolveOptionalCanvasModule();
const REGISTERED_FONT_FILES = new Set();

function resolveFontFilePath(fontFile) {
  if (!fontFile || typeof fontFile !== 'string') return null;
  const trimmed = fontFile.trim();
  if (!trimmed) return null;
  if (path.isAbsolute(trimmed) && fs.existsSync(trimmed)) return trimmed;
  const fromRoot = path.resolve(process.cwd(), trimmed);
  if (fs.existsSync(fromRoot)) return fromRoot;
  const fromService = path.resolve(__dirname, trimmed);
  if (fs.existsSync(fromService)) return fromService;
  return null;
}

function ensurePresetFontLoaded(paidStyle = {}) {
  const fontFile = resolveFontFilePath(paidStyle.fontFile);
  const fontFamily = String(paidStyle.fontFamily || '').trim();

  if (
    OPTIONAL_CANVAS?.mod &&
    typeof OPTIONAL_CANVAS.mod.GlobalFonts?.registerFromPath === 'function' &&
    fontFile &&
    !REGISTERED_FONT_FILES.has(fontFile)
  ) {
    try {
      OPTIONAL_CANVAS.mod.GlobalFonts.registerFromPath(
        fontFile,
        fontFamily || undefined
      );
      REGISTERED_FONT_FILES.add(fontFile);
    } catch (_) {
      // Continuar con el nombre de familia si ya existe en el sistema
    }
  }

  return fontFamily || 'Inter';
}

function rgbaArrayToCss([r = 255, g = 255, b = 255, a = 255] = []) {
  const alpha = clampNumber(Number(a) / 255, 0, 1, 2);
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}

function wrapCanvasLines(
  ctx,
  text,
  maxWidthPx,
  maxLines = RENDER_DEFAULTS.maxSubtitleLines,
  preserveWords = false
) {
  const words = sanitizeSubtitleRenderText(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidthPx) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (!preserveWords && ctx.measureText(word).width > maxWidthPx) {
        let chunk = '';
        for (const ch of Array.from(word)) {
          const nextChunk = `${chunk}${ch}`;
          if (ctx.measureText(nextChunk).width <= maxWidthPx) {
            chunk = nextChunk;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return preserveWords ? lines : lines.slice(0, Math.max(1, maxLines));
}

function resolveEffectiveSubtitleStyle({ presetConfig, subtitleParams }) {
  const fallbackStyle = getPresetSubtitleStyle(
    subtitleParams?.styleKey || presetConfig?.key || 'default',
    subtitleParams?.variantKey || null
  );
  return {
    ...fallbackStyle,
    ...(subtitleParams?.style || {})
  };
}

function resolveBottomRatio({ aspectRatio, isPaidStyled, paidStyle, safeZones }) {
  if (isPaidStyled) {
    return (
      (aspectRatio === '9:16'
        ? paidStyle.bottomRatio9x16
        : paidStyle.bottomRatioDefault) ??
      safeZones?.subtitleBottomRatio ??
      (aspectRatio === '9:16' ? 0.84 : 0.88)
    );
  }
  return (
    safeZones?.subtitleBottomRatio ?? (aspectRatio === '9:16' ? 0.84 : 0.88)
  );
}

function resolveWidthRatio({ isPaidStyled, paidStyle, safeZones }) {
  if (isPaidStyled) {
    return (
      paidStyle.maxLineWidthRatio ?? safeZones?.subtitleMaxWidthRatio ?? 0.84
    );
  }
  return safeZones?.subtitleMaxWidthRatio ?? 0.84;
}

function renderSubtitleWithCanvas({
  cleanText,
  highlight = [],
  pngPath,
  width,
  height,
  aspectRatio,
  subtitleMode,
  presetConfig,
  subtitleParams = null,
  safeZones = null
}) {
  if (!OPTIONAL_CANVAS?.mod) return null;

  try {
    const { createCanvas } = OPTIONAL_CANVAS.mod;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    const isPaidStyled = subtitleMode === 'preset_styled';
    const paidStyle = resolveEffectiveSubtitleStyle({
      presetConfig,
      subtitleParams
    });
    const maxLines =
      Number(
        subtitleParams?.sync?.maxLines || subtitleParams?.sync?.maxLinesPerCue
      ) || RENDER_DEFAULTS.maxSubtitleLines;

    const baseFontSize =
      aspectRatio === '9:16'
        ? Math.max(36, Math.round(width * 0.052))
        : Math.max(34, Math.round(height * 0.045));
    let fontSize = isPaidStyled
      ? Math.max(28, Math.round(baseFontSize * (paidStyle.fontScale || 1)))
      : baseFontSize;

    const fontFamily = isPaidStyled
      ? ensurePresetFontLoaded(paidStyle)
      : 'Inter';
    const fontWeight = isPaidStyled
      ? String(paidStyle.fontWeight || '700')
      : '700';

    ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const textColor = isPaidStyled ? paidStyle.rgba : [255, 255, 255, 255];
    const outlineColor = isPaidStyled
      ? paidStyle.outlineRgba
      : [0, 0, 0, 225];
    const boxColor = isPaidStyled ? paidStyle.boxRgba : [0, 0, 0, 0];
    const shouldDrawBox = isPaidStyled
      ? paidStyle.showBox === true &&
        Array.isArray(boxColor) &&
        Number(boxColor[3]) > 0
      : Array.isArray(boxColor) && Number(boxColor[3]) > 0;

    const widthRatio = resolveWidthRatio({
      isPaidStyled,
      paidStyle,
      safeZones
    });
    const strict = Boolean(subtitleParams?.treatment);
    const maxLineWidthPx = Math.round(width * widthRatio);
    const safeWidth = () => maxLineWidthPx - (strict ? Math.ceil(fontSize * 1.1) : 0);
    const fit = () => wrapCanvasLines(ctx, cleanText, safeWidth(), maxLines, strict);
    const fits = lines => lines.length <= maxLines &&
      lines.every(line => ctx.measureText(line).width <= safeWidth());
    let lines = fit();
    while (strict && !fits(lines) && fontSize > 28) {
      fontSize -= 1;
      ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;
      lines = fit();
    }
    if (!lines.length || (strict && !fits(lines))) return null;

    const gapScale = isPaidStyled ? paidStyle.lineGapScale || 1.4 : 1.4;
    const lineHeightPx = Math.round(fontSize * 1.15);
    const lineGapPx = Math.max(
      6,
      Math.round(fontSize * 0.25 * (gapScale / 1.4))
    );
    const totalTextHeight =
      lines.length * lineHeightPx + (lines.length - 1) * lineGapPx;

    const bottomRatio = resolveBottomRatio({
      aspectRatio,
      isPaidStyled,
      paidStyle,
      safeZones
    });

    const centerX = Math.round(width / 2);
    const safeBottom = strict ? Math.min(bottomRatio, safeZones?.subtitleBottomRatio ?? bottomRatio) : bottomRatio;
    const bottomAnchorY = Math.round(height * safeBottom) - (strict ? Math.ceil(fontSize * 0.3) : 0);
    const blockTopY = Math.max(20, bottomAnchorY - totalTextHeight);
    if (strict && blockTopY + totalTextHeight > bottomAnchorY) return null;

    if (shouldDrawBox) {
      const longestLineW = Math.max(
        ...lines.map((l) => ctx.measureText(l).width)
      );
      const padX = Math.round(fontSize * 0.45);
      const padY = Math.round(fontSize * 0.25);
      const boxW = Math.min(width - 24, Math.round(longestLineW + padX * 2));
      const boxH = Math.round(totalTextHeight + padY * 2);
      const boxX = Math.max(12, Math.round(centerX - boxW / 2));
      const boxY = Math.max(12, Math.round(blockTopY - padY));

      ctx.fillStyle = rgbaArrayToCss(boxColor);
      ctx.fillRect(boxX, boxY, boxW, boxH);
    }

    let wordOffset = 0;
    lines.forEach((line, idx) => {
      const y = blockTopY + idx * (lineHeightPx + lineGapPx);
      if (Array.isArray(outlineColor) && Number(outlineColor[3]) > 0) {
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.12));
        ctx.strokeStyle = rgbaArrayToCss(outlineColor);
        ctx.strokeText(line, centerX, y);
      }
      ctx.fillStyle = rgbaArrayToCss(textColor);
      ctx.fillText(line, centerX, y);
      if (!highlight.length) return;
      const words = line.split(' ');
      const left = centerX - ctx.measureText(line).width / 2;
      for (const [index, word] of words.entries()) {
        if (!highlight.includes(wordOffset + index)) continue;
        const prefix = words.slice(0, index).join(' ');
        const x = left + ctx.measureText(prefix ? prefix + ' ' : '').width;
        const wordWidth = ctx.measureText(word).width;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, wordWidth, lineHeightPx);
        ctx.clip();
        ctx.fillStyle = rgbaArrayToCss(subtitleParams.accentRgba);
        ctx.fillText(line, centerX, y);
        ctx.restore();
        ctx.fillStyle = rgbaArrayToCss(subtitleParams.accentRgba);
        ctx.fillRect(x, y + lineHeightPx, wordWidth, Math.max(2, Math.round(fontSize * 0.06)));
      }
      wordOffset += words.length;
    });

    const buf = canvas.toBuffer('image/png');
    fs.writeFileSync(pngPath, buf);
    return pngPath;
  } catch (_) {
    return null;
  }
}

const BITMAP_5X7 = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
  ',': ['00000', '00000', '00000', '00000', '00110', '00110', '01100'],
  ':': ['00000', '00110', '00110', '00000', '00110', '00110', '00000'],
  ';': ['00000', '00110', '00110', '00000', '00110', '00110', '01100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  "'": ['00110', '00110', '00100', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00100', '00100', '01000', '10000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '%': ['11001', '11010', '00100', '01000', '01011', '10011', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000']
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function encodeRgbaToPngBuffer(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);
}

function sanitizeSubtitleRenderText(text = '') {
  return String(text || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeGlyphChar(ch) {
  const folded = String(ch || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return BITMAP_5X7[folded] ? folded : '?';
}

function wrapBitmapLines(
  text,
  maxCharsPerLine,
  maxLines = RENDER_DEFAULTS.maxSubtitleLines
) {
  const words = sanitizeSubtitleRenderText(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (word.length > maxCharsPerLine) {
        for (let i = 0; i < word.length; i += maxCharsPerLine) {
          lines.push(word.slice(i, i + maxCharsPerLine));
        }
        current = '';
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, Math.max(1, maxLines));
}

function blendPixel(rgba, width, height, x, y, [r, g, b, a]) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 0 || py < 0 || px >= width || py >= height || a <= 0) return;

  const idx = (py * width + px) * 4;
  const alpha = Math.min(1, a / 255);
  const invAlpha = 1 - alpha;

  rgba[idx] = Math.round(r * alpha + rgba[idx] * invAlpha);
  rgba[idx + 1] = Math.round(g * alpha + rgba[idx + 1] * invAlpha);
  rgba[idx + 2] = Math.round(b * alpha + rgba[idx + 2] * invAlpha);
  const nextAlpha = Math.max(rgba[idx + 3], Math.round(alpha * 255));
  rgba[idx + 3] = nextAlpha;
}

function fillRectBlend(rgba, width, height, x0, y0, w, h, color) {
  const startX = Math.max(0, Math.floor(x0));
  const startY = Math.max(0, Math.floor(y0));
  const endX = Math.min(width, Math.ceil(x0 + w));
  const endY = Math.min(height, Math.ceil(y0 + h));

  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      blendPixel(rgba, width, height, x, y, color);
    }
  }
}

function drawBitmapTextLine(
  rgba,
  width,
  height,
  line,
  centerX,
  topY,
  scale,
  color,
  outlineColor
) {
  const chars = Array.from(line);
  const charAdvance = 6 * scale;
  const lineWidth = chars.length * charAdvance - scale;
  const startX = Math.round(centerX - lineWidth / 2);
  const outlinePx = Math.max(1, Math.round(scale * 0.45));

  chars.forEach((rawCh, cIdx) => {
    const glyph = BITMAP_5X7[normalizeGlyphChar(rawCh)];
    const gx = startX + cIdx * charAdvance;

    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (bits[col] !== '1') continue;
        const px = gx + col * scale;
        const py = topY + row * scale;

        if (outlineColor && outlineColor[3] > 0) {
          fillRectBlend(
            rgba,
            width,
            height,
            px - outlinePx,
            py,
            scale,
            scale,
            outlineColor
          );
          fillRectBlend(
            rgba,
            width,
            height,
            px + outlinePx,
            py,
            scale,
            scale,
            outlineColor
          );
          fillRectBlend(
            rgba,
            width,
            height,
            px,
            py - outlinePx,
            scale,
            scale,
            outlineColor
          );
          fillRectBlend(
            rgba,
            width,
            height,
            px,
            py + outlinePx,
            scale,
            scale,
            outlineColor
          );
        }

        fillRectBlend(rgba, width, height, px, py, scale, scale, color);
      }
    }
  });
}

function renderSubtitleSegmentPng({
  text,
  highlight = [],
  pngPath,
  width,
  height,
  aspectRatio,
  subtitleMode,
  presetConfig,
  subtitleParams = null,
  safeZones = null
}) {
  const cleanText = sanitizeSubtitleRenderText(text);
  if (!cleanText) return null;

  const canvasRendered = renderSubtitleWithCanvas({
    cleanText,
    highlight,
    pngPath,
    width,
    height,
    aspectRatio,
    subtitleMode,
    presetConfig,
    subtitleParams,
    safeZones
  });
  if (canvasRendered) return canvasRendered;
  if (subtitleParams?.treatment) {
    throw Object.assign(new Error('Studio Lite subtitle overlay could not be rendered'), {
      code: 'SUBTITLE_RENDER_FAILED'
    });
  }

  const isPaidStyled = subtitleMode === 'preset_styled';
  const paidStyle = resolveEffectiveSubtitleStyle({
    presetConfig,
    subtitleParams
  });
  const maxLines =
    Number(
      subtitleParams?.sync?.maxLines || subtitleParams?.sync?.maxLinesPerCue
    ) || RENDER_DEFAULTS.maxSubtitleLines;

  const baseScale =
    aspectRatio === '9:16'
      ? Math.max(3, Math.round(width / 160))
      : Math.max(3, Math.round(height / 180));
  const scale = isPaidStyled
    ? Math.max(3, Math.round(baseScale * (paidStyle.fontScale || 1)))
    : baseScale;

  const textColor = isPaidStyled ? paidStyle.rgba : [255, 255, 255, 255];
  const outlineColor = isPaidStyled
    ? paidStyle.outlineRgba
    : [0, 0, 0, 225];
  const boxColor = isPaidStyled ? paidStyle.boxRgba : [0, 0, 0, 0];
  const shouldDrawBox = isPaidStyled
    ? paidStyle.showBox === true &&
      Array.isArray(boxColor) &&
      Number(boxColor[3]) > 0
    : Array.isArray(boxColor) && Number(boxColor[3]) > 0;

  const widthRatio = resolveWidthRatio({
    isPaidStyled,
    paidStyle,
    safeZones
  });
  const maxLineWidthPx = Math.round(width * widthRatio);
  const charAdvance = 6 * scale;
  const maxCharsPerLine = Math.max(
    10,
    Math.floor(maxLineWidthPx / charAdvance)
  );
  const lines = wrapBitmapLines(cleanText, maxCharsPerLine, maxLines);
  if (!lines.length) return null;

  const gapScale = isPaidStyled ? paidStyle.lineGapScale || 1.4 : 1.4;
  const lineHeightPx = 7 * scale;
  const lineGapPx = Math.max(4, Math.round(scale * gapScale));
  const totalTextHeight =
    lines.length * lineHeightPx + (lines.length - 1) * lineGapPx;

  const longestLineLen = Math.max(
    ...lines.map((l) => Array.from(l).length)
  );
  const boxWidth = longestLineLen * charAdvance + Math.round(scale * 3.5);
  const boxHeight = totalTextHeight + Math.round(scale * 2.5);

  const bottomRatio = resolveBottomRatio({
    aspectRatio,
    isPaidStyled,
    paidStyle,
    safeZones
  });

  const centerX = Math.round(width / 2);
  const bottomAnchorY = Math.round(height * bottomRatio);
  const blockTopY = Math.max(20, bottomAnchorY - totalTextHeight);
  const boxLeftX = Math.max(12, Math.round(centerX - boxWidth / 2));
  const boxTopY = Math.max(12, Math.round(blockTopY - scale * 1.25));

  const rgba = Buffer.alloc(width * height * 4, 0);
  if (shouldDrawBox) {
    fillRectBlend(
      rgba,
      width,
      height,
      boxLeftX,
      boxTopY,
      boxWidth,
      boxHeight,
      boxColor
    );
  }

  lines.forEach((line, idx) => {
    const y = blockTopY + idx * (lineHeightPx + lineGapPx);
    drawBitmapTextLine(
      rgba,
      width,
      height,
      line,
      centerX,
      y,
      scale,
      textColor,
      outlineColor
    );
  });

  const pngBuffer = encodeRgbaToPngBuffer(width, height, rgba);
  fs.writeFileSync(pngPath, pngBuffer);
  return pngPath;
}

function getAudioDuration(filePath, required = false) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const seconds = Number(metadata?.format?.duration);
      if (required && (!Number.isFinite(seconds) || seconds <= 0 ||
          !metadata?.streams?.some(stream => stream.codec_type === 'audio'))) {
        return reject(new Error('Audio duration could not be measured'));
      }
      resolve(seconds || RENDER_DEFAULTS.defaultAudioDurationSeconds);
    });
  });
}

function getSceneAudioPath(scene) {
  const url = scene?.audio?.audioUrl || scene?.audio?.url || scene?.audio?.fileUrl || scene?.audioUrl;
  return url ? path.join(PUBLIC_DIR, String(url).replace(/^\/+/, '')) : null;
}

function timingError(code, detail) {
  return Object.assign(new Error(detail), { code });
}

function audioIdentity(file) {
  const { dev, ino, size, mtimeMs } = fs.statSync(file);
  return [dev, ino, size, mtimeMs].join(':');
}

async function prepareSubtitleTimeline(payload, config = resolveRenderConfig(payload)) {
  const scenes = payload.llmDirective?.structuredScript?.scenes ??
    payload.structuredScript?.scenes ?? payload.scenes ?? [];
  const { fps, targetDurationSeconds, endingBufferSeconds } = config;
  const target = targetDurationSeconds * fps;
  const totalFrames = Math.round(target);
  if (!scenes.length || !Number.isFinite(target) || target <= 0 ||
      Math.abs(target - totalFrames) > 1e-7) {
    throw timingError('SUBTITLE_DURATION_UNAVAILABLE', 'The approved duration must fit the composition frame grid');
  }
  const entries = [];
  for (const [index, scene] of scenes.entries()) {
    const audioPath = getSceneAudioPath(scene);
    let identity;
    let seconds;
    try {
      if (!audioPath?.startsWith(path.join(PUBLIC_DIR, 'audio') + path.sep)) throw new Error('Invalid audio path');
      identity = audioIdentity(audioPath);
      seconds = await getAudioDuration(audioPath, true);
      if (identity !== audioIdentity(audioPath)) throw new Error('Audio changed during measurement');
    } catch {
      throw timingError('SUBTITLE_TIMING_UNAVAILABLE', 'Scene audio duration could not be verified');
    }
    const narration = scene.voiceoverText ?? '';
    let words = matchNarrationTiming(narration, scene.audio?.timedWords, seconds);
    if (!words.length) words = matchNarrationTiming(narration, scene.audio?.alignmentTimedWords, seconds);
    if (!words.length && config.subtitles.resolvedParams.treatment === 'word') {
      throw timingError('SUBTITLE_TIMING_UNAVAILABLE', 'Word-by-word requires complete, valid timing for the finalized scene narration');
    }
    const buffer = index === scenes.length - 1 ? endingBufferSeconds : 0;
    const minFrames = Math.ceil(Math.max(0.5, seconds + buffer) * fps);
    entries.push({ audioPath, identity, seconds, narration, words, minFrames, sceneNumber: scene.sceneNumber });
  }
  const requiredFrames = entries.reduce((sum, entry) => sum + entry.minFrames, 0);
  if (requiredFrames > totalFrames) {
    throw timingError('SUBTITLE_DURATION_UNAVAILABLE', 'Measured narration and the ending buffer exceed the approved duration');
  }
  let minimum = 0;
  let previousEnd = 0;
  for (const entry of entries) {
    minimum += entry.minFrames;
    const end = minimum + Math.floor((totalFrames - requiredFrames) * minimum / requiredFrames);
    entry.duration = (end - previousEnd) / fps;
    previousEnd = end;
  }
  return { fps, targetDurationSeconds, endingBufferSeconds, entries };
}

function normalizeSceneDurationsToTarget(
  sceneItems = [],
  targetDurationSeconds = null
) {
  if (!Array.isArray(sceneItems) || !sceneItems.length) return [];
  const targetSec = Number(targetDurationSeconds);
  if (!Number.isFinite(targetSec) || targetSec <= 0) {
    return sceneItems;
  }

  const rawTotal = sceneItems.reduce(
    (acc, item) => acc + (Number(item.rawSceneDuration) || 0),
    0
  );
  if (rawTotal <= 0) {
    const evenDur = Number((targetSec / sceneItems.length).toFixed(2));
    return sceneItems.map((item, idx) => {
      const prevSum = evenDur * idx;
      const dur =
        idx === sceneItems.length - 1
          ? Math.max(0.5, Number((targetSec - prevSum).toFixed(2)))
          : Math.max(0.5, evenDur);
      return { ...item, sceneDuration: dur };
    });
  }

  const scaleFactor = targetSec / rawTotal;
  if (Math.abs(scaleFactor - 1) < 0.02) {
    return sceneItems;
  }

  let running = 0;
  return sceneItems.map((item, idx) => {
    const isLast = idx === sceneItems.length - 1;
    const scaled = isLast
      ? Math.max(0.5, Number((targetSec - running).toFixed(2)))
      : Math.max(0.5, Number((item.rawSceneDuration * scaleFactor).toFixed(2)));
    running = Number((running + scaled).toFixed(2));
    return {
      ...item,
      sceneDuration: scaled
    };
  });
}

function resolveRenderConfig(masterPayload = {}) {
  const payloadWithParams = ensurePayloadResolvedParams(masterPayload);
  const canonicalContext =
    payloadWithParams.canonicalContext &&
    typeof payloadWithParams.canonicalContext === 'object'
      ? payloadWithParams.canonicalContext
      : {};
  const settings =
    payloadWithParams.settings && typeof payloadWithParams.settings === 'object'
      ? payloadWithParams.settings
      : {};
  const settingsSubtitles =
    settings.subtitles && typeof settings.subtitles === 'object'
      ? settings.subtitles
      : {};
  const settingsWatermark =
    settings.watermark && typeof settings.watermark === 'object'
      ? settings.watermark
      : {};

  const resolvedParams = payloadWithParams.resolvedParams || {};
  const resolvedFormat = resolvedParams.format || {};
  const resolvedVisualFormat = resolvedParams.visualFormat || {};
  const resolvedSubtitles = resolvedParams.subtitles || {};
  const resolvedVoiceAndScript = resolvedParams.voiceAndScript || {};

  const rawPlan =
    canonicalContext?.plan ||
    resolvedParams?.planKey ||
    resolvedParams?.meta?.userPlan ||
    payloadWithParams?.meta?.userPlan ||
    'free_trial';
  const planPolicy = resolvePlanPolicy(rawPlan);
  const userPlan = planPolicy?.key || 'free_trial';
  const isFreePlan = userPlan === 'free_trial';

  const requestedResolution =
    canonicalContext?.resolution ||
    settings.resolution ||
    resolvedFormat.resolution ||
    payloadWithParams?.videoConfig?.resolution ||
    (isFreePlan
      ? RENDER_DEFAULTS.defaultResolutionFree
      : RENDER_DEFAULTS.defaultResolutionPaid);

  const resolution = isFreePlan
    ? RENDER_DEFAULTS.defaultResolutionFree
    : requestedResolution === RENDER_DEFAULTS.defaultResolutionFree
      ? RENDER_DEFAULTS.defaultResolutionFree
      : RENDER_DEFAULTS.defaultResolutionPaid;

  const aspectRatio =
    canonicalContext?.aspectRatio ||
    settings.aspectRatio ||
    resolvedFormat.aspectRatio ||
    payloadWithParams?.visual?.aspectRatio ||
    payloadWithParams?.videoConfig?.aspectRatio ||
    RENDER_DEFAULTS.defaultAspectRatio;

  const rawBasePresetCandidate =
    canonicalContext?.preset ||
    resolvedParams?.preset?.key ||
    payloadWithParams?.userInputs?.preset ||
    payloadWithParams?.videoConfig?.preset ||
    payloadWithParams?.meta?.preset ||
    'default';

  const rawVariantCandidate =
    canonicalContext?.presetVariant ||
    resolvedParams?.presetVariant ||
    payloadWithParams?.userInputs?.presetVariant ||
    payloadWithParams?.userInputs?.variant ||
    null;

  const variantMeta = getVariantEntry(rawVariantCandidate);
  const resolvedVariantKey = variantMeta ? variantMeta.key : null;
  const resolvedBasePresetKey = resolveGlobalPresetKey(rawBasePresetCandidate);
  const effectiveBasePreset = variantMeta?.basePreset
    ? resolveGlobalPresetKey(variantMeta.basePreset)
    : resolvedBasePresetKey;

  const enginePreset = PRESETS[effectiveBasePreset];
  const engineRender = enginePreset?.renderDirective;
  const presetKey = resolveRenderPresetKey(effectiveBasePreset);
  const presetConfig = Object.hasOwn(CAMERA_MOTION_PROFILES, engineRender?.cameraMotion)
    ? {
        key: effectiveBasePreset,
        label: enginePreset.label,
        motion: engineRender.cameraMotion,
        eqFilter: engineRender.eqFilter
      }
    : PRESET_CONFIGS[presetKey] || PRESET_CONFIGS.default;

  const rawVisualStyleCandidate =
    canonicalContext?.visualStyle ||
    settings.visualStyle ||
    resolvedVisualFormat?.style ||
    variantMeta?.visualStyle ||
    null;

  const styleInput =
    typeof rawVisualStyleCandidate === 'object' && rawVisualStyleCandidate !== null
      ? rawVisualStyleCandidate.key || rawVisualStyleCandidate.id || ''
      : rawVisualStyleCandidate;

  const useResolvedStyle = canonicalContext.product === 'studio_lite' &&
    resolvedVisualFormat.style?.key === canonicalContext.visualStyle && Boolean(canonicalContext.visualStyle);
  const normalizedVisualStyleKey = useResolvedStyle
    ? canonicalContext.visualStyle
    : styleInput ? normalizeVisualStyleKey(styleInput) : null;

  const visualStyleConfig =
    (normalizedVisualStyleKey && VISUAL_STYLES[normalizedVisualStyleKey]) || null;

  const subtitlesEnabled =
    typeof settingsSubtitles.enabled === 'boolean'
      ? settingsSubtitles.enabled
      : typeof resolvedSubtitles.enabled === 'boolean'
        ? resolvedSubtitles.enabled
        : true;

  const resolvedSubtitlePack = resolveSubtitleStyle({
    preset: effectiveBasePreset,
    presetVariant: resolvedVariantKey,
    aspectRatio,
    resolution,
    plan: userPlan
  });

  const subtitleMode =
    resolvedSubtitles?.videoMeta?.mode ||
    resolvedSubtitlePack.videoMeta.mode ||
    (isFreePlan ? 'static' : 'preset_styled');

  const subtitleEffectStyle =
    resolvedSubtitles?.style?.effectStyle ||
    resolvedSubtitlePack.style.effectStyle;

  const mergedSubtitlesParams = {
    ...resolvedSubtitlePack,
    ...resolvedSubtitles,
    style: {
      ...resolvedSubtitlePack.style,
      ...(resolvedSubtitles.style || {})
    },
    sync: {
      ...resolvedSubtitlePack.sync,
      ...(resolvedSubtitles.sync || {})
    },
    videoMeta: {
      ...resolvedSubtitlePack.videoMeta,
      ...(resolvedSubtitles.videoMeta || {}),
      enabled: subtitlesEnabled,
      mode: subtitleMode,
      effectStyle: subtitleEffectStyle
    }
  };

  const watermark =
    typeof settingsWatermark.enabled === 'boolean'
      ? isFreePlan || !planPolicy.allowCustomOverrides
        ? true
        : settingsWatermark.enabled
      : isFreePlan;

  const resolvedWidth =
    Number(settings.width) > 0
      ? Number(settings.width)
      : resolvedFormat.width || null;

  const resolvedHeight =
    Number(settings.height) > 0
      ? Number(settings.height)
      : resolvedFormat.height || null;

  const resolvedFps =
    Number(settings.fps) > 0
      ? Number(settings.fps)
      : Number(resolvedFormat.fps) || RENDER_DEFAULTS.defaultFps;

  const bufferLimits = SAFETY_LIMITS?.endingBufferSeconds || {};
  const minBuffer = bufferLimits.min ?? 1;
  const maxBuffer = bufferLimits.max ?? 4;
  const defaultBuffer = bufferLimits.defaultValue ?? 1.5;

  const rawEndingBuffer =
    typeof resolvedVoiceAndScript?.script?.endingBufferSeconds === 'number'
      ? resolvedVoiceAndScript.script.endingBufferSeconds
      : typeof payloadWithParams?.orchestration?.endingBufferSeconds === 'number'
        ? payloadWithParams.orchestration.endingBufferSeconds
        : (payloadWithParams?.llmDirective?.structuredScript
            ?.endingBufferSeconds ?? defaultBuffer);

  const endingBufferCandidate = Math.max(
    Number(rawEndingBuffer) || defaultBuffer,
    minBuffer
  );
  const endingBufferSeconds = clampNumber(
    endingBufferCandidate,
    minBuffer,
    maxBuffer,
    2
  );

  const rawMediaMode =
    canonicalContext?.mediaMode ||
    settings.mediaMode ||
    resolvedVisualFormat?.mediaMode?.key ||
    DEFAULT_PLAN_POLICY.defaultMediaMode ||
    'static_only';
  const effectiveMediaModeKey =
    typeof normalizeVisualMediaModeKey === 'function'
      ? normalizeVisualMediaModeKey(rawMediaMode)
      : normalizeMediaMode(
          rawMediaMode,
          DEFAULT_PLAN_POLICY.defaultMediaMode || 'static_only'
        );

  const targetDurationSeconds =
    Number(
      canonicalContext?.targetDurationSeconds ||
        settings.durationSeconds ||
        payloadWithParams?.targetDurationSeconds ||
        30
    ) || 30;

  return {
    userPlan,
    isFreePlan,
    resolution,
    aspectRatio,
    targetDurationSeconds,
    safeZones: resolvedFormat.safeZones || RENDER_DEFAULTS.safeZones,
    preset: effectiveBasePreset,
    presetKey: presetConfig.key,
    presetLabel: variantMeta?.label || presetConfig.label,
    presetVariant: resolvedVariantKey,
    presetCategory: variantMeta?.category || null,
    presetConfig,
    visualStyle: visualStyleConfig
      ? visualStyleConfig.key
      : normalizedVisualStyleKey,
    visualStyleConfig,
    mediaMode: {
      ...(typeof resolvedVisualFormat?.mediaMode === 'object'
        ? resolvedVisualFormat.mediaMode
        : {}),
      key: effectiveMediaModeKey,
      applyCameraZoomInRender:
        effectiveMediaModeKey === 'static_only'
          ? VISUAL_MEDIA_MODES.static_only.applyCameraZoomInRender
          : (resolvedVisualFormat?.mediaMode?.applyCameraZoomInRender ??
            'by_scene_type')
    },
    watermark,
    subtitles: {
      enabled: subtitlesEnabled,
      mode: subtitleMode,
      effectStyle: subtitleEffectStyle,
      styleKey: mergedSubtitlesParams.styleKey,
      variantKey: mergedSubtitlesParams.variantKey,
      resolvedParams: mergedSubtitlesParams
    },
    width: resolvedWidth,
    height: resolvedHeight,
    fps: resolvedFps,
    watermarkConfig: {
      enabled: watermark,
      text: settingsWatermark.text || RENDER_DEFAULTS.watermark.text,
      position: settingsWatermark.position || RENDER_DEFAULTS.watermark.position
    },
    sfxDirective: resolvedVoiceAndScript?.sfxDirective || { enabled: false },
    endingBufferSeconds
  };
}

function getTargetDimensions(
  aspectRatio = RENDER_DEFAULTS.defaultAspectRatio,
  resolution = RENDER_DEFAULTS.defaultResolutionPaid,
  explicitDims = null
) {
  if (
    explicitDims &&
    Number.isFinite(Number(explicitDims.width)) &&
    Number.isFinite(Number(explicitDims.height)) &&
    Number(explicitDims.width) > 0 &&
    Number(explicitDims.height) > 0
  ) {
    return {
      width: Number(explicitDims.width),
      height: Number(explicitDims.height)
    };
  }

  return getAspectDimensions(aspectRatio, resolution);
}

function splitSubtitleChunks(
  text = '',
  maxWords = RENDER_DEFAULTS.maxSubtitleWordsPerLine
) {
  const words = sanitizeSubtitleRenderText(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const chunks = [];
  for (let i = 0; i < words.length; i += maxWords) {
    chunks.push(words.slice(i, i + maxWords).join(' '));
  }
  return chunks;
}

function buildTimedChunks({
  text,
  duration,
  maxWords = RENDER_DEFAULTS.maxSubtitleWordsPerLine,
  minCueDuration = 0.6
}) {
  const chunks = splitSubtitleChunks(text, maxWords);
  if (!chunks.length) return [];

  const totalWords = chunks.reduce(
    (acc, chunk) => acc + chunk.split(/\s+/).length,
    0
  );

  let currentTime = 0;
  return chunks.map((chunk, idx) => {
    const wordCount = chunk.split(/\s+/).length;
    const isLast = idx === chunks.length - 1;
    const chunkDuration = isLast
      ? Math.max(0.5, duration - currentTime)
      : Math.max(minCueDuration, (wordCount / Math.max(1, totalWords)) * duration);

    const start = currentTime;
    const end = isLast
      ? duration
      : Math.min(duration, currentTime + chunkDuration);
    currentTime = end;

    return {
      index: idx + 1,
      text: chunk,
      start,
      end
    };
  });
}

function buildSyncedWordBlocks(
  words = [],
  duration = RENDER_DEFAULTS.defaultAudioDurationSeconds,
  {
    maxWords = RENDER_DEFAULTS.maxSubtitleWordsPerCue,
    maxPauseSec = RENDER_DEFAULTS.maxSubtitlePauseSeconds,
    exact = false
  } = {}
) {
  if (!Array.isArray(words) || !words.length) return [];

  const normalizedWords = exact ? readTimedWords(words, duration) : words
    .map((w) => {
      const cleaned = sanitizeSubtitleRenderText(w?.text ?? w?.word ?? '');
      const rawStart = Number(w?.start ?? w?.start_time ?? w?.startTime);
      const rawEnd = Number(w?.end ?? w?.end_time ?? w?.endTime);
      const start = Number.isFinite(rawStart)
        ? Math.max(0, Math.min(duration, rawStart))
        : 0;
      const end = Number.isFinite(rawEnd)
        ? Math.max(start + 0.12, Math.min(duration, rawEnd))
        : Math.min(duration, start + 0.25);
      return { text: cleaned, start, end };
    })
    .filter((w) => Boolean(w.text));

  if (!normalizedWords.length) return [];

  const blocks = [];
  let bucket = [];

  const flushBucket = (nextWordStart = null) => {
    if (!bucket.length) return;
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    const text = bucket
      .map((item) => item.text)
      .join(' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    let endTime = last.end;
    if (typeof nextWordStart === 'number' && Number.isFinite(nextWordStart)) {
      endTime = Math.min(
        endTime,
        Math.max(first.start + 0.25, nextWordStart - 0.03)
      );
    } else {
      endTime = endTime + 0.18;
    }
    endTime = Math.min(duration, Math.max(first.start + 0.3, endTime));

    if (exact) {
      blocks.push({ text, words: bucket });
    } else if (text && endTime > first.start) {
      blocks.push({
        index: blocks.length + 1,
        text,
        start: Number(first.start.toFixed(2)),
        end: Number(endTime.toFixed(2))
      });
    }
    bucket = [];
  };

  for (let i = 0; i < normalizedWords.length; i++) {
    const word = normalizedWords[i];
    const prevWord = bucket.length ? bucket[bucket.length - 1] : null;

    if (prevWord) {
      const gap = word.start - prevWord.end;
      const endsSentence = /[.!?:;…]+["')\]]*$/.test(prevWord.text);
      const endsComma = /,["')\]]*$/.test(prevWord.text);

      if (
        bucket.length >= maxWords ||
        gap >= maxPauseSec ||
        (endsSentence && bucket.length >= 2) ||
        (endsComma && bucket.length >= 3)
      ) {
        flushBucket(word.start);
      }
    }

    bucket.push(word);
  }

  flushBucket(null);
  return blocks;
}

function resolveSceneSubtitleSegments({
  subtitleSegments,
  words = [],
  timedWords = [],
  emphasisPhrases,
  text,
  duration,
  audioDuration = duration,
  subtitleParams = null
}) {
  const syncCfg = subtitleParams?.sync || {};
  const maxWords =
    Number(syncCfg.maxWordsPerCue || syncCfg.maxWordsPerSegment) ||
    RENDER_DEFAULTS.maxSubtitleWordsPerCue;
  const maxPauseSec =
    Number(syncCfg.maxPauseSeconds) || RENDER_DEFAULTS.maxSubtitlePauseSeconds;

  if (subtitleParams?.treatment === 'word') {
    const blocks = buildSyncedWordBlocks(timedWords, duration, { maxWords, maxPauseSec, exact: true });
    if (!blocks.length) {
      throw Object.assign(new Error('Word-by-word subtitles require valid scene-local speech timing'), {
        code: 'SUBTITLE_TIMING_UNAVAILABLE'
      });
    }
    return blocks.flatMap(block => block.words.flatMap((word, index) => {
      const active = { text: block.text, start: word.start, end: word.end, highlight: [index] };
      const last = block.words[index - 1];
      return last && last.end < word.start
        ? [{ text: block.text, start: last.end, end: word.start, highlight: [] }, active]
        : [active];
    }));
  }
  if (subtitleParams?.treatment === 'keyword') {
    const synced = buildSyncedWordBlocks(timedWords, audioDuration, { maxWords, maxPauseSec });
    const cues = synced.length ? synced : buildTimedChunks({ text, duration: audioDuration, maxWords, minCueDuration: 0 });
    return highlightKeywordCues(cues, emphasisPhrases);
  }
  if (Array.isArray(words) && words.length > 0) {
    const synced = buildSyncedWordBlocks(words, duration, { maxWords, maxPauseSec });
    if (synced.length || !subtitleParams?.treatment) return synced;
  }

  if (Array.isArray(subtitleSegments) && subtitleSegments.length > 0) {
    return subtitleSegments;
  }

  console.warn(
    `⚠️ [Subtitles] No words ni subtitleSegments disponibles. Usando timing estimado.`
  );

  return buildTimedChunks({
    text,
    duration,
    maxWords:
      Number(subtitleParams?.style?.maxWordsPerLine) ||
      RENDER_DEFAULTS.maxSubtitleWordsPerLine
  });
}

function resolveSceneSfxFile(sfxCue, sfxDirective = {}) {
  if (!sfxCue || sfxCue.enabled !== true || !sfxDirective?.enabled) {
    return null;
  }

  const candidatePaths = [
    sfxCue.filePath,
    sfxCue.audioUrl
      ? path.join(PUBLIC_DIR, String(sfxCue.audioUrl).replace(/^\/+/, ''))
      : null,
    sfxCue.fileName
      ? path.join(SFX_LIBRARY_DIR, String(sfxCue.fileName).replace(/^\/+/, ''))
      : null
  ].filter(Boolean);

  for (const fullPath of candidatePaths) {
    if (fs.existsSync(fullPath)) {
      const volume = clampNumber(
        Number(
          sfxCue.volume ??
            sfxDirective.defaultVolume ??
            RENDER_DEFAULTS.defaultSfxVolume
        ),
        RENDER_DEFAULTS.minSfxVolume,
        RENDER_DEFAULTS.maxSfxVolume,
        2
      );
      const offsetSec = Math.max(
        0,
        Number(
          sfxCue.offsetSeconds ?? RENDER_DEFAULTS.defaultSfxOffsetSeconds
        ) || 0
      );
      return { path: fullPath, volume, offsetSec };
    }
  }

  return null;
}

function resolveClipCandidatePath(
  scene = {},
  jobId = '',
  allowMotionClip = true
) {
  if (!allowMotionClip) return null;

  if (scene?.video?.filePath && fs.existsSync(scene.video.filePath)) {
    return scene.video.filePath;
  }

  const relClip =
    scene?.video?.clipUrl ||
    scene?.video?.videoUrl ||
    scene?.video?.url ||
    scene?.clipUrl ||
    null;

  if (relClip) {
    const resolvedFromRel = path.join(
      PUBLIC_DIR,
      String(relClip).replace(/^\/+/, '')
    );
    if (fs.existsSync(resolvedFromRel)) {
      return resolvedFromRel;
    }
  }

  const sceneNum = scene?.sceneNumber;
  if (jobId && sceneNum) {
    for (const suffix of ['_clip.mp4', '_motion.mp4']) {
      const candidate = path.join(
        VIDEO_OUTPUT_DIR,
        `${jobId}_scene_${sceneNum}${suffix}`
      );
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

function runFfmpegClip({
  imagePath = null,
  videoClipPath = null,
  audioPath,
  duration,
  outputClipPath,
  fps,
  baseVideoFilter,
  overlayAssets = [],
  padAudioSeconds = 0,
  sfxAsset = null
}) {
  return new Promise((resolve, reject) => {
    const cmd = ffmpeg();
    const usesPreRenderedClip = Boolean(
      videoClipPath && fs.existsSync(videoClipPath)
    );

    if (usesPreRenderedClip) {
      cmd.input(videoClipPath).inputOptions(['-stream_loop', '-1', '-an']);
    } else if (imagePath && fs.existsSync(imagePath)) {
      cmd.input(imagePath).inputOptions(['-loop', '1']);
    } else {
      return reject(
        new Error(
          'No se encontró ni clip de video ni imagen base para renderizar la escena.'
        )
      );
    }

    cmd.input(audioPath);

    const overlayStartIndex = 2;
    overlayAssets.forEach((asset) => {
      cmd.input(asset.pngPath).inputOptions(['-loop', '1']);
    });

    const hasSfx = Boolean(sfxAsset?.path && fs.existsSync(sfxAsset.path));
    const sfxInputIndex = overlayStartIndex + overlayAssets.length;
    if (hasSfx) {
      cmd.input(sfxAsset.path);
    }

    const outputOptions = [
      '-c:v libx264',
      '-c:a aac',
      `-b:a ${RENDER_DEFAULTS.audioBitrate}`,
      '-pix_fmt yuv420p',
      `-r ${fps}`,
      `-t ${duration}`
    ];

    const complexParts = [];

    if (overlayAssets.length > 0) {
      complexParts.push(`[0:v]${baseVideoFilter}[v0]`);
      let currentLabel = 'v0';

      overlayAssets.forEach((asset, idx) => {
        const inputIdx = overlayStartIndex + idx;
        const nextLabel =
          idx === overlayAssets.length - 1 ? 'vout' : `v${idx + 1}`;
        const enableClause =
          typeof asset.start === 'number' && typeof asset.end === 'number'
            ? (asset.exact ? `:enable='gte(t,${asset.start})*lt(t,${asset.end})'`
              : `:enable='between(t,${asset.start.toFixed(2)},${asset.end.toFixed(2)})'`)
            : '';
        complexParts.push(
          `[${currentLabel}][${inputIdx}:v]overlay=0:0${enableClause}[${nextLabel}]`
        );
        currentLabel = nextLabel;
      });
    } else if (usesPreRenderedClip) {
      complexParts.push(`[0:v]${baseVideoFilter}[vout]`);
    }

    const voiceChain =
      padAudioSeconds > 0
        ? `[1:a]apad=pad_dur=${padAudioSeconds}[voice_ready]`
        : `[1:a]aresample=async=1[voice_ready]`;

    if (hasSfx) {
      const delayMs = Math.round((sfxAsset.offsetSec || 0) * 1000);
      complexParts.push(voiceChain);
      complexParts.push(
        `[${sfxInputIndex}:a]volume=${sfxAsset.volume},adelay=${delayMs}|${delayMs}[sfx_ready]`
      );
      complexParts.push(
        `[voice_ready][sfx_ready]amix=inputs=2:duration=first:dropout_transition=1:normalize=0[aout]`
      );
    } else if (overlayAssets.length > 0 || usesPreRenderedClip) {
      complexParts.push(voiceChain);
    }

    if (complexParts.length > 0) {
      cmd.complexFilter(complexParts.join(';'));
      if (overlayAssets.length > 0 || usesPreRenderedClip) {
        outputOptions.push('-map', '[vout]');
      } else {
        cmd.videoFilters(baseVideoFilter);
        outputOptions.push('-map', '0:v');
      }

      if (hasSfx) {
        outputOptions.push('-map', '[aout]');
      } else if (overlayAssets.length > 0 || usesPreRenderedClip) {
        outputOptions.push('-map', '[voice_ready]');
      } else {
        outputOptions.push('-map', '1:a');
      }
    } else {
      cmd.videoFilters(baseVideoFilter);
      if (padAudioSeconds > 0) {
        cmd.audioFilters(`apad=pad_dur=${padAudioSeconds}`);
      }
      outputOptions.push('-map', '0:v', '-map', '1:a');
    }

    cmd
      .outputOptions(outputOptions)
      .save(outputClipPath)
      .on('end', () => resolve(outputClipPath))
      .on('error', (err) => reject(err));
  });
}

async function renderSceneClip({
  imagePath = null,
  videoClipPath = null,
  resolvedMediaType = null,
  audioPath,
  duration,
  outputClipPath,
  renderConfig,
  subtitleText,
  subtitleSegments = [],
  subtitleWords = [],
  subtitleTimedWords = [],
  subtitleAudioDuration,
  subtitleEmphasisPhrases,
  sfxAsset = null,
  sceneIndex,
  jobId,
  sceneNumber,
  padAudioSeconds = 0,
  globalStartSec = 0,
  globalEndSec = null,
  totalVideoDuration = null
}) {
  const { width, height } = getTargetDimensions(
    renderConfig.aspectRatio,
    renderConfig.resolution,
    { width: renderConfig.width, height: renderConfig.height }
  );
  const is720 = renderConfig.resolution === RENDER_DEFAULTS.defaultResolutionFree;

  const usesPreRenderedClip = Boolean(
    videoClipPath && fs.existsSync(videoClipPath)
  );
  const zoomRule =
    renderConfig.mediaMode?.applyCameraZoomInRender ?? 'by_scene_type';
  const sceneMediaType =
    resolvedMediaType || (usesPreRenderedClip ? 'video_clip' : 'static_image');

  const shouldApplyCameraMotion =
    !usesPreRenderedClip &&
    (zoomRule === true ||
      zoomRule === 'all' ||
      (zoomRule === 'by_scene_type' &&
        (sceneMediaType === 'static_image' ||
          sceneMediaType === 'motion_image')));

  const baseVideoFilter = usesPreRenderedClip
    ? `fps=${renderConfig.fps},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}${renderConfig.presetConfig?.eqFilter ? `,${renderConfig.presetConfig.eqFilter}` : ''}`
    : buildBaseVideoFilter({
        width,
        height,
        duration,
        fps: renderConfig.fps,
        presetConfig: renderConfig.presetConfig,
        presetKey: renderConfig.presetKey || renderConfig.preset,
        variant: renderConfig.presetVariant || null,
        sceneIndex,
        safeZones: renderConfig.safeZones,
        applyCameraMotion: shouldApplyCameraMotion,
        globalStartSec,
        globalEndSec,
        totalVideoDuration
      });

  const overlayAssets = [];

  if (renderConfig.watermark) {
    const wmPath = path.join(TEMP_DIR, `${jobId}_s${sceneNumber}_wm.png`);
    await renderWatermarkPng({
      fs,
      optionalCanvas: OPTIONAL_CANVAS,
      blendPixel,
      drawBitmapTextLine,
      encodeRgbaToPngBuffer,
      pngPath: wmPath,
      width,
      height,
      is720
    });
    overlayAssets.push({ pngPath: wmPath });
  }

  try {
    const params = renderConfig.subtitles.resolvedParams;
    const activeSegments = renderConfig.subtitles.enabled && subtitleText
      ? resolveSceneSubtitleSegments({
          subtitleSegments,
          words: subtitleWords,
          timedWords: subtitleTimedWords,
          emphasisPhrases: subtitleEmphasisPhrases,
          text: subtitleText,
          duration,
          audioDuration: subtitleAudioDuration,
          subtitleParams: params
        })
      : [];

    for (const [idx, seg] of activeSegments.entries()) {
      const pngPath = path.join(TEMP_DIR, `${jobId}_s${sceneNumber}_sub_${idx}.png`);
      const builtPath = renderSubtitleSegmentPng({
        text: seg.text,
        highlight: seg.highlight,
        pngPath,
        width,
        height,
        aspectRatio: renderConfig.aspectRatio,
        subtitleMode: renderConfig.subtitles.mode,
        presetConfig: renderConfig.presetConfig,
        subtitleParams: params,
        safeZones: renderConfig.safeZones
      });
      if (builtPath) overlayAssets.push({ pngPath: builtPath, start: seg.start, end: seg.end, exact: params.treatment === 'word' });
      else if (params.treatment) {
        throw Object.assign(new Error('Missing Studio Lite subtitle overlay'), { code: 'SUBTITLE_RENDER_FAILED' });
      }
    }
    await runFfmpegClip({
      imagePath,
      videoClipPath,
      audioPath,
      duration,
      outputClipPath,
      fps: renderConfig.fps,
      baseVideoFilter,
      overlayAssets,
      padAudioSeconds,
      sfxAsset
    });
  } catch (err) {
    if (renderConfig.subtitles.enabled && renderConfig.subtitles.resolvedParams.treatment) {
      if (err.code?.startsWith?.('SUBTITLE_')) throw err;
      throw Object.assign(new Error('Studio Lite subtitle composition failed', { cause: err }), {
        code: 'SUBTITLE_RENDER_FAILED'
      });
    }
    console.warn(
      `⚠️ [Render] Falló overlay/mezcla en escena ${sceneIndex + 1}, reintentando clip base:`,
      err?.message || err
    );

    const fallbackFilter = `fps=${renderConfig.fps},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`;
    await runFfmpegClip({
      imagePath,
      videoClipPath: usesPreRenderedClip ? videoClipPath : null,
      audioPath,
      duration,
      outputClipPath,
      fps: renderConfig.fps,
      baseVideoFilter: fallbackFilter,
      overlayAssets: [],
      padAudioSeconds,
      sfxAsset: null
    });
  } finally {
    overlayAssets.forEach((asset) => {
      if (asset?.pngPath && fs.existsSync(asset.pngPath)) {
        fs.unlinkSync(asset.pngPath);
      }
    });
  }

  return outputClipPath;
}

function concatSceneClips({ clipPaths, outputVideoPath, jobId }) {
  return new Promise((resolve, reject) => {
    const concatListPath = path.join(TEMP_DIR, `${jobId}_concat.txt`);
    const fileContent = clipPaths
      .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
      .join('\n');
    fs.writeFileSync(concatListPath, fileContent, 'utf8');

    ffmpeg()
      .input(concatListPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions(['-c copy'])
      .save(outputVideoPath)
      .on('end', () => {
        [concatListPath, ...clipPaths].forEach((f) => {
          if (fs.existsSync(f)) fs.unlinkSync(f);
        });
        resolve(outputVideoPath);
      })
      .on('error', (err) => {
        [concatListPath, ...clipPaths].forEach((f) => {
          if (fs.existsSync(f)) fs.unlinkSync(f);
        });
        reject(err);
      });
  });
}

async function renderFinalVideo(rawPayload, subtitleTimeline = null) {
  const masterPayload = ensurePayloadResolvedParams(
    rawPayload?.payload || rawPayload?.data || rawPayload || {}
  );
  const resolvedParams = masterPayload.resolvedParams;
  const structuredScript =
    masterPayload?.llmDirective?.structuredScript ||
    masterPayload?.structuredScript ||
    (Array.isArray(masterPayload?.scenes) ? masterPayload : null);

  const scenes = structuredScript?.scenes || [];
  if (!Array.isArray(scenes) || !scenes.length) {
    throw new Error(
      'No hay escenas disponibles en el payload para renderizar.'
    );
  }

  const jobId =
    masterPayload?.canonicalContext?.jobId ||
    masterPayload.jobId ||
    masterPayload?.meta?.jobId ||
    `job_${Date.now()}`;

  const renderConfig = resolveRenderConfig(masterPayload);
  const treatment = renderConfig.subtitles.resolvedParams.treatment;
  if (renderConfig.subtitles.enabled && treatment === 'keyword') requireProductionEmphasis(scenes);
  const timeline = renderConfig.subtitles.enabled && (treatment === 'word' || treatment === 'keyword')
    ? subtitleTimeline ?? await prepareSubtitleTimeline(masterPayload, renderConfig) : null;
  if (timeline && (timeline.entries.length !== scenes.length || timeline.fps !== renderConfig.fps ||
      timeline.targetDurationSeconds !== renderConfig.targetDurationSeconds ||
      timeline.endingBufferSeconds !== renderConfig.endingBufferSeconds)) {
    throw timingError('SUBTITLE_TIMING_UNAVAILABLE', 'Audio or composition changed after subtitle validation');
  }
  const { width, height } = getTargetDimensions(
    renderConfig.aspectRatio,
    renderConfig.resolution,
    { width: renderConfig.width, height: renderConfig.height }
  );

  console.log(
    `🎬 [Render Paso 4] Job: ${jobId} | Plan: ${renderConfig.userPlan} | Preset: ${renderConfig.presetLabel} | MediaMode: ${renderConfig.mediaMode.key} | Formato: ${renderConfig.aspectRatio} | Resolución: ${renderConfig.resolution} (${width}x${height}) | TargetDur: ${renderConfig.targetDurationSeconds}s | Buffer final: ${renderConfig.endingBufferSeconds}s`
  );

  const allowMotionClip = renderConfig.mediaMode.key !== 'static_only';
  const rawPreparedScenes = [];

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const isLastScene = i === scenes.length - 1;
    const relImage =
      scene?.visual?.imageUrl ||
      scene?.visual?.url ||
      scene?.visual?.fileUrl ||
      scene?.imageUrl ||
      null;
    const audioPath = getSceneAudioPath(scene);
    const timing = timeline?.entries[i];
    if (timing && (timing.sceneNumber !== scene.sceneNumber || timing.audioPath !== audioPath ||
        timing.narration !== scene.voiceoverText || !audioPath || !fs.existsSync(audioPath) ||
        timing.identity !== audioIdentity(audioPath))) {
      throw timingError('SUBTITLE_TIMING_UNAVAILABLE', 'Scene audio or narration changed after subtitle validation');
    }

    const clipCandidatePath = resolveClipCandidatePath(
      scene,
      jobId,
      allowMotionClip
    );

    const resolvedMediaType = resolveSceneMediaTypeSafe(
      renderConfig.mediaMode || {},
      scene.role || 'body',
      scene.mediaType ||
        scene?.video?.mediaType ||
        scene?.visual?.mediaType ||
        null
    );

    const hasValidClipOnDisk = Boolean(
      clipCandidatePath && fs.existsSync(clipCandidatePath)
    );
    const imagePath = relImage
      ? path.join(PUBLIC_DIR, String(relImage).replace(/^\/+/, ''))
      : null;
    const hasValidImageOnDisk = Boolean(imagePath && fs.existsSync(imagePath));
    if (!audioPath || (!hasValidClipOnDisk && !hasValidImageOnDisk)) {
      throw new Error(
        `Faltan archivos visuales o audio en la escena ${scene?.sceneNumber} (audio: ${audioPath}, clip: ${clipCandidatePath}, imagen: ${relImage}).`
      );
    }

    if (!fs.existsSync(audioPath)) {
      throw new Error(
        `No existe en disco el archivo de audio de la escena ${scene.sceneNumber}: ${audioPath}`
      );
    }

    const useClipInput =
      allowMotionClip &&
      (resolvedMediaType === 'video_clip' ||
        resolvedMediaType === 'motion_image') &&
      hasValidClipOnDisk;

    const sfxAsset = resolveSceneSfxFile(
      scene.sfxCue,
      renderConfig.sfxDirective
    );

    const audioDuration = timing?.seconds ?? await getAudioDuration(audioPath);
    const rawSceneDuration = isLastScene
      ? Number((audioDuration + renderConfig.endingBufferSeconds).toFixed(2))
      : Number(audioDuration.toFixed(2));

    rawPreparedScenes.push({
      scene,
      isLastScene,
      imagePath: hasValidImageOnDisk ? imagePath : null,
      videoClipPath: useClipInput ? clipCandidatePath : null,
      resolvedMediaType: useClipInput ? resolvedMediaType : 'static_image',
      audioPath,
      sfxAsset,
      rawSceneDuration,
      timing,
      sceneDuration: timing?.duration ?? rawSceneDuration
    });
  }

  const normalizedScenes = timeline ? rawPreparedScenes : normalizeSceneDurationsToTarget(
    rawPreparedScenes,
    renderConfig.targetDurationSeconds
  );

  let cursorSec = 0;
  const preparedScenes = normalizedScenes.map((item) => {
    const globalStartSec = timeline ? cursorSec : Number(cursorSec.toFixed(2));
    const end = globalStartSec + item.sceneDuration;
    const globalEndSec = timeline ? end : Number(end.toFixed(2));
    cursorSec = globalEndSec;
    return {
      ...item,
      globalStartSec,
      globalEndSec
    };
  });

  const totalVideoDuration = Number(cursorSec.toFixed(2));
  const clipPaths = [];

  for (let i = 0; i < preparedScenes.length; i++) {
    const item = preparedScenes[i];
    const clipPath = path.join(
      TEMP_DIR,
      `${jobId}_clip_${item.scene.sceneNumber}.mp4`
    );

    await renderSceneClip({
      imagePath: item.imagePath,
      videoClipPath: item.videoClipPath,
      resolvedMediaType: item.resolvedMediaType,
      audioPath: item.audioPath,
      duration: item.sceneDuration,
      outputClipPath: clipPath,
      renderConfig,
      subtitleText: item.scene.voiceoverText,
      subtitleSegments:
        item.scene?.audio?.subtitleSegments || item.scene?.subtitleSegments || [],
      subtitleWords: item.scene?.audio?.words || item.scene?.words || [],
      subtitleTimedWords: item.timing?.words ?? [],
      subtitleAudioDuration: item.timing?.seconds,
      subtitleEmphasisPhrases: item.scene?.voiceDirection?.emphasisPhrases,
      sfxAsset: item.sfxAsset,
      sceneIndex: i,
      jobId,
      sceneNumber: item.scene.sceneNumber,
      padAudioSeconds: item.timing
        ? Math.max(0, Number((item.sceneDuration - item.timing.seconds).toFixed(6)))
        : item.isLastScene ? renderConfig.endingBufferSeconds : 0,
      globalStartSec: item.globalStartSec,
      globalEndSec: item.globalEndSec,
      totalVideoDuration
    });

    clipPaths.push(clipPath);
  }

  const videoFileName = `${jobId}_step4_render.mp4`;
  const finalOutputPath = path.join(VIDEO_OUTPUT_DIR, videoFileName);

  await concatSceneClips({
    clipPaths,
    outputVideoPath: finalOutputPath,
    jobId
  });

  const videoUrl = `/videos/${videoFileName}`;
  console.log(
    `✅ [Render Paso 4] Video ensamblado en: ${videoUrl} (${totalVideoDuration}s)`
  );

  const updatedPayload = {
    ...masterPayload,
    resolvedParams: {
      ...resolvedParams,
      planKey: renderConfig.userPlan,
      presetVariant: renderConfig.presetVariant,
      format: {
        ...(resolvedParams.format || {}),
        aspectRatio: renderConfig.aspectRatio,
        resolution: renderConfig.resolution,
        width,
        height
      },
      visualFormat: {
        ...(resolvedParams.visualFormat || {}),
        style: renderConfig.visualStyle,
        mediaMode: {
          ...(resolvedParams.visualFormat?.mediaMode || {}),
          key: renderConfig.mediaMode.key
        }
      },
      subtitles: renderConfig.subtitles.resolvedParams
    },
    meta: {
      ...(masterPayload.meta || {}),
      jobId
    },
    video: {
      ...(masterPayload.video || {}),
      jobId,
      fileName: videoFileName,
      videoUrl,
      durationSeconds: totalVideoDuration,
      preset: renderConfig.preset,
      presetVariant: renderConfig.presetVariant,
      presetLabel: renderConfig.presetLabel,
      visualStyle: renderConfig.visualStyle,
      resolution: renderConfig.resolution,
      width,
      height,
      fps: renderConfig.fps,
      aspectRatio: renderConfig.aspectRatio,
      watermark: renderConfig.watermark,
      subtitles: {
        enabled: renderConfig.subtitles.enabled,
        mode: renderConfig.subtitles.mode,
        effectStyle: renderConfig.subtitles.effectStyle,
        styleKey: renderConfig.subtitles.styleKey,
        variantKey: renderConfig.subtitles.variantKey
      },
      endingBufferSeconds: renderConfig.endingBufferSeconds,
      renderedAt: new Date().toISOString()
    }
  };

  return {
    videoFileName,
    videoUrl,
    actualDurationSeconds: totalVideoDuration,
    durationSeconds: totalVideoDuration,
    preset: renderConfig.preset,
    presetVariant: renderConfig.presetVariant,
    visualStyle: renderConfig.visualStyle,
    resolution: renderConfig.resolution,
    subtitlesEnabled: renderConfig.subtitles.enabled,
    subtitleMode: renderConfig.subtitles.mode,
    watermark: renderConfig.watermark,
    renderedAt: new Date(),
    payload: updatedPayload
  };
}

module.exports = {
  renderFinalVideo,
  prepareSubtitleTimeline,
  resolveRenderConfig,
  getTargetDimensions,
  PRESET_CONFIGS
};
