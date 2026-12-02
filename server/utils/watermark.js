// utils/watermark.js
const path = require('path');
const {
  WATERMARK_DEFAULTS: GLOBAL_WATERMARK_DEFAULTS,
  RENDER_DEFAULTS
} = require('../config/globals');

const GLOBAL_WATERMARK =
  GLOBAL_WATERMARK_DEFAULTS || RENDER_DEFAULTS?.watermark || {};

const WATERMARK_DEFAULTS = {
  slogan:
    GLOBAL_WATERMARK.slogan ||
    RENDER_DEFAULTS?.watermark?.text ||
    'Power by Cempa.ai',
  position:
    GLOBAL_WATERMARK.position ||
    RENDER_DEFAULTS?.watermark?.position ||
    'top_right',
  logoRelativePath:
    GLOBAL_WATERMARK.logoRelativePath ||
    path.join('..', 'assets', 'cempa-logo-transparent.png'),
  minEdgeInset: GLOBAL_WATERMARK.minEdgeInset ?? 12,
  pad720: GLOBAL_WATERMARK.pad720 ?? 18,
  padHd: GLOBAL_WATERMARK.padHd ?? 28,
  iconSize720: GLOBAL_WATERMARK.iconSize720 ?? 48,
  iconSizeHd: GLOBAL_WATERMARK.iconSizeHd ?? 70,
  gapY720: GLOBAL_WATERMARK.gapY720 ?? 6,
  gapYHd: GLOBAL_WATERMARK.gapYHd ?? 8,
  fontSize720: GLOBAL_WATERMARK.fontSize720 ?? 15,
  fontSizeHd: GLOBAL_WATERMARK.fontSizeHd ?? 22,
  fontWeight: GLOBAL_WATERMARK.fontWeight || '600',
  fontFamily: GLOBAL_WATERMARK.fontFamily || '"Inter", sans-serif',
  logoAlpha: GLOBAL_WATERMARK.logoAlpha ?? 0.85,
  textAlpha: GLOBAL_WATERMARK.textAlpha ?? 0.88,
  textColor: GLOBAL_WATERMARK.textColor || '#FFFFFF',
  shadowColor: GLOBAL_WATERMARK.shadowColor || 'rgba(0, 0, 0, 0.55)',
  shadowBlur720: GLOBAL_WATERMARK.shadowBlur720 ?? 4,
  shadowBlurHd: GLOBAL_WATERMARK.shadowBlurHd ?? 6,
  shadowOffsetX: GLOBAL_WATERMARK.shadowOffsetX ?? 0,
  shadowOffsetY: GLOBAL_WATERMARK.shadowOffsetY ?? 1,
  bitmapScale720: GLOBAL_WATERMARK.bitmapScale720 ?? 2,
  bitmapScaleHd: GLOBAL_WATERMARK.bitmapScaleHd ?? 3,
  bitmapCharAdvance: GLOBAL_WATERMARK.bitmapCharAdvance ?? 6,
  bitmapFillRgba: GLOBAL_WATERMARK.bitmapFillRgba || [255, 255, 255, 215],
  bitmapOutlineRgba: GLOBAL_WATERMARK.bitmapOutlineRgba || [0, 0, 0, 120]
};

const WATERMARK_LOGO_PATH =
  process.env.WATERMARK_LOGO_PATH ||
  path.join(__dirname, WATERMARK_DEFAULTS.logoRelativePath);
const WATERMARK_SLOGAN = WATERMARK_DEFAULTS.slogan;

async function renderWatermarkPng({
  fs,
  optionalCanvas,
  drawBitmapTextLine,
  encodeRgbaToPngBuffer,
  pngPath,
  width,
  height,
  is720,
  position = WATERMARK_DEFAULTS.position
}) {
  const padX = is720 ? WATERMARK_DEFAULTS.pad720 : WATERMARK_DEFAULTS.padHd;
  const padY = is720 ? WATERMARK_DEFAULTS.pad720 : WATERMARK_DEFAULTS.padHd;
  const minInset = WATERMARK_DEFAULTS.minEdgeInset;
  const logoExists =
    fs &&
    typeof fs.existsSync === 'function' &&
    fs.existsSync(WATERMARK_LOGO_PATH);

  if (optionalCanvas?.mod && logoExists) {
    try {
      const { createCanvas, loadImage } = optionalCanvas.mod;
      if (
        typeof createCanvas === 'function' &&
        typeof loadImage === 'function'
      ) {
        const logoImg = await loadImage(WATERMARK_LOGO_PATH);
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);

        const iconSize = is720
          ? WATERMARK_DEFAULTS.iconSize720
          : WATERMARK_DEFAULTS.iconSizeHd;
        const gapY = is720
          ? WATERMARK_DEFAULTS.gapY720
          : WATERMARK_DEFAULTS.gapYHd;
        const fontSize = is720
          ? WATERMARK_DEFAULTS.fontSize720
          : WATERMARK_DEFAULTS.fontSizeHd;

        ctx.font = `${WATERMARK_DEFAULTS.fontWeight} ${fontSize}px ${WATERMARK_DEFAULTS.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        const textW = Math.ceil(ctx.measureText(WATERMARK_SLOGAN).width);
        const blockW = Math.max(iconSize, textW);
        const blockH = iconSize + gapY + fontSize;

        const isLeft = String(position || '').includes('left');
        const isBottom = String(position || '').includes('bottom');

        const blockLeftX = isLeft
          ? Math.max(minInset, padX)
          : Math.max(minInset, width - blockW - padX);
        const centerX = Math.round(blockLeftX + blockW / 2);
        const logoX = Math.round(centerX - iconSize / 2);
        const logoY = isBottom
          ? Math.max(minInset, height - blockH - padY)
          : Math.max(minInset, padY);
        const textY = logoY + iconSize + gapY;

        ctx.save();
        ctx.globalAlpha = WATERMARK_DEFAULTS.logoAlpha;
        ctx.drawImage(logoImg, logoX, logoY, iconSize, iconSize);
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = WATERMARK_DEFAULTS.textAlpha;
        ctx.shadowColor = WATERMARK_DEFAULTS.shadowColor;
        ctx.shadowBlur = is720
          ? WATERMARK_DEFAULTS.shadowBlur720
          : WATERMARK_DEFAULTS.shadowBlurHd;
        ctx.shadowOffsetX = WATERMARK_DEFAULTS.shadowOffsetX;
        ctx.shadowOffsetY = WATERMARK_DEFAULTS.shadowOffsetY;
        ctx.fillStyle = WATERMARK_DEFAULTS.textColor;
        ctx.fillText(WATERMARK_SLOGAN, centerX, textY);
        ctx.restore();

        fs.writeFileSync(pngPath, canvas.toBuffer('image/png'));
        console.log('[Watermark] Generado con Canvas:', pngPath);
        return pngPath;
      }
    } catch (err) {
      console.warn(
        '[Watermark] Falló Canvas, usando fallback:',
        err?.message || err
      );
    }
  } else {
    console.log('[Watermark] Canvas o logo no disponible:', {
      hasCanvasMod: Boolean(optionalCanvas?.mod),
      logoExists,
      WATERMARK_LOGO_PATH
    });
  }

  if (
    typeof drawBitmapTextLine === 'function' &&
    typeof encodeRgbaToPngBuffer === 'function'
  ) {
    try {
      const scale = is720
        ? WATERMARK_DEFAULTS.bitmapScale720
        : WATERMARK_DEFAULTS.bitmapScaleHd;
      const charAdvance = WATERMARK_DEFAULTS.bitmapCharAdvance * scale;
      const textW = WATERMARK_SLOGAN.length * charAdvance;
      const isLeft = String(position || '').includes('left');
      const isBottom = String(position || '').includes('bottom');

      const centerX = isLeft
        ? Math.max(Math.round(textW / 2) + minInset, padX + Math.round(textW / 2))
        : Math.max(
            Math.round(textW / 2) + minInset,
            width - Math.round(textW / 2) - padX
          );
      const topY = isBottom
        ? Math.max(minInset, height - 7 * scale - padY)
        : Math.max(minInset, padY);

      const rgba = Buffer.alloc(width * height * 4, 0);
      drawBitmapTextLine(
        rgba,
        width,
        height,
        WATERMARK_SLOGAN,
        centerX,
        topY,
        scale,
        WATERMARK_DEFAULTS.bitmapFillRgba,
        WATERMARK_DEFAULTS.bitmapOutlineRgba
      );

      const pngBuffer = encodeRgbaToPngBuffer(width, height, rgba);
      fs.writeFileSync(pngPath, pngBuffer);
      console.log('[Watermark] Generado con fallback bitmap:', pngPath);
      return pngPath;
    } catch (err) {
      console.warn(
        '[Watermark] Falló fallback bitmap:',
        err?.message || err
      );
    }
  }

  return null;
}

module.exports = {
  WATERMARK_LOGO_PATH,
  WATERMARK_SLOGAN,
  renderWatermarkPng
};
