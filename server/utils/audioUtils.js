// utils/audioUtils.js
const ffmpeg = require('fluent-ffmpeg');
const { GLOBALS } = require('../config/globals');

let ffmpegStaticPath = null;
let ffprobeStaticPath = null;

try {
  ffmpegStaticPath = require('ffmpeg-static');
} catch (_) {
  ffmpegStaticPath = null;
}

try {
  ffprobeStaticPath = require('ffprobe-static')?.path || null;
} catch (_) {
  ffprobeStaticPath = null;
}

const resolvedFfmpegPath = process.env.FFMPEG_PATH || ffmpegStaticPath;
const resolvedFfprobePath = process.env.FFPROBE_PATH || ffprobeStaticPath;

if (resolvedFfmpegPath) {
  ffmpeg.setFfmpegPath(resolvedFfmpegPath);
}

if (resolvedFfprobePath) {
  ffmpeg.setFfprobePath(resolvedFfprobePath);
}

const DEFAULT_DURATION_FALLBACK =
  GLOBALS?.RENDER_DEFAULTS?.defaultAudioDurationSeconds ?? 0;

async function getAudioDuration(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error('Ruta de archivo de audio inválida para getAudioDuration.');
  }

  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        return reject(err);
      }

      const rawDuration = Number(metadata?.format?.duration);
      const duration =
        Number.isFinite(rawDuration) && rawDuration > 0
          ? rawDuration
          : DEFAULT_DURATION_FALLBACK;

      resolve(duration);
    });
  });
}

module.exports = {
  getAudioDuration
};
