// server/services/usageCostService.js
require('dotenv').config();
const {
  USAGE_COST_DEFAULTS: GLOBAL_USAGE_COST_DEFAULTS,
  PLAN_POLICIES,
  PRODUCTS,
  PRESET_VARIANTS,
  resolvePresetKey
} = require('../config/globals');
const {
  clampNumber,
  normalizeKey,
  buildUsageRecord
} = require('../utils/sharedHelpers');

const usageRecords = new Map();

const DEFAULT_PLAN_KEY =
  (PLAN_POLICIES && Object.keys(PLAN_POLICIES)[0]) || 'free_trial';
const DEFAULT_PRODUCT_KEY =
  (PRODUCTS && Object.keys(PRODUCTS)[0]) || 'studio_lite';

function normalizeVariantKeySafe(rawVariant) {
  if (!rawVariant || typeof rawVariant !== 'string') return null;
  const cleaned = rawVariant
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return null;
  const variants = PRESET_VARIANTS || {};
  if (Object.prototype.hasOwnProperty.call(variants, cleaned)) {
    return variants[cleaned]?.key || cleaned;
  }
  const underscored = cleaned.replace(/-/g, '_');
  if (Object.prototype.hasOwnProperty.call(variants, underscored)) {
    return variants[underscored]?.key || underscored;
  }
  return null;
}

const SAFE_GLOBAL_USAGE =
  GLOBAL_USAGE_COST_DEFAULTS && typeof GLOBAL_USAGE_COST_DEFAULTS === 'object'
    ? GLOBAL_USAGE_COST_DEFAULTS
    : {};

const USAGE_COST_DEFAULTS = {
  currency: 'USD',
  minRate: 0,
  maxRate: 100,
  maxTotalCost: 1000000,
  defaultClipDurationSeconds: 5,
  ...SAFE_GLOBAL_USAGE,
  rates: {
    llmPer1kTokens: 0.002,
    ttsPer1kChars: 0.015,
    imagePerUnit: 0.02,
    videoClipPerSecond: 0.08,
    renderPerSecond: 0.001,
    musicMixPerJob: 0.002,
    sfxPerCue: 0.0015,
    ...(SAFE_GLOBAL_USAGE.rates || {})
  }
};

const BASE_RATES = USAGE_COST_DEFAULTS.rates || {};
const MIN_RATE = USAGE_COST_DEFAULTS.minRate ?? 0;
const MAX_RATE = USAGE_COST_DEFAULTS.maxRate ?? 100;

// Tarifas estimadas de referencia (ajustables por .env, overrides o costo reportado)
const DEFAULT_RATES = {
  llmPer1kTokens: clampNumber(
    process.env.COST_LLM_PER_1K_TOKENS,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.llmPer1kTokens ?? 0.002
  ),
  ttsPer1kChars: clampNumber(
    process.env.COST_TTS_PER_1K_CHARS,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.ttsPer1kChars ?? 0.015
  ),
  imagePerUnit: clampNumber(
    process.env.COST_IMAGE_PER_UNIT,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.imagePerUnit ?? 0.02
  ),
  videoClipPerSecond: clampNumber(
    process.env.COST_VIDEO_CLIP_PER_SEC,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.videoClipPerSecond ?? 0.08
  ),
  renderPerSecond: clampNumber(
    process.env.COST_RENDER_PER_SEC,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.renderPerSecond ?? 0.001
  ),
  musicMixPerJob: clampNumber(
    process.env.COST_MUSIC_MIX_PER_JOB,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.musicMixPerJob ?? 0.002
  ),
  sfxPerCue: clampNumber(
    process.env.COST_SFX_PER_CUE,
    MIN_RATE,
    MAX_RATE,
    BASE_RATES.sfxPerCue ?? 0.0015
  )
};

function roundCost(value) {
  const maxTotal = USAGE_COST_DEFAULTS.maxTotalCost ?? 1000000;
  const num = clampNumber(value, 0, maxTotal, 6);
  return Math.round(num * 1e6) / 1e6;
}

function resolveEffectiveRates(overrides = {}) {
  const src = overrides && typeof overrides === 'object' ? overrides : {};
  return {
    llmPer1kTokens: clampNumber(
      src.llmPer1kTokens ?? DEFAULT_RATES.llmPer1kTokens,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.llmPer1kTokens
    ),
    ttsPer1kChars: clampNumber(
      src.ttsPer1kChars ?? DEFAULT_RATES.ttsPer1kChars,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.ttsPer1kChars
    ),
    imagePerUnit: clampNumber(
      src.imagePerUnit ?? DEFAULT_RATES.imagePerUnit,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.imagePerUnit
    ),
    videoClipPerSecond: clampNumber(
      src.videoClipPerSecond ?? DEFAULT_RATES.videoClipPerSecond,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.videoClipPerSecond
    ),
    renderPerSecond: clampNumber(
      src.renderPerSecond ?? DEFAULT_RATES.renderPerSecond,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.renderPerSecond
    ),
    musicMixPerJob: clampNumber(
      src.musicMixPerJob ?? DEFAULT_RATES.musicMixPerJob,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.musicMixPerJob
    ),
    sfxPerCue: clampNumber(
      src.sfxPerCue ?? DEFAULT_RATES.sfxPerCue,
      MIN_RATE,
      MAX_RATE,
      DEFAULT_RATES.sfxPerCue
    )
  };
}

function initJobUsage(jobId, meta = {}) {
  const normalizedPlan = normalizeKey(
    meta.userPlan,
    {},
    PLAN_POLICIES || {},
    DEFAULT_PLAN_KEY
  );
  const normalizedProduct = normalizeKey(
    meta.product,
    {},
    PRODUCTS || {},
    DEFAULT_PRODUCT_KEY
  );
  const rawPresetCandidate = meta.userInputs?.preset ?? meta.preset ?? null;
  const resolvedPreset = rawPresetCandidate
    ? resolvePresetKey(rawPresetCandidate)
    : null;
  const rawVariantCandidate =
    meta.userInputs?.presetVariant ?? meta.presetVariant ?? null;
  const resolvedVariant = normalizeVariantKeySafe(rawVariantCandidate);

  const nowIso = new Date().toISOString();
  const record = {
    jobId,
    userId: meta.userId || null,
    userPlan: normalizedPlan,
    product: normalizedProduct,
    preset: resolvedPreset,
    presetVariant: resolvedVariant,
    mediaMode: meta.mediaMode || null,
    createdAt: nowIso,
    updatedAt: nowIso,
    steps: {},
    totals: {
      llmTokens: 0,
      ttsCharacters: 0,
      imagesGenerated: 0,
      videoClipsGenerated: 0,
      sfxCuesCount: 0,
      audioSeconds: 0,
      renderDurationSeconds: 0,
      totalLatencyMs: 0,
      estimatedCostUsd: 0,
      reportedCostUsd: 0,
      finalCostUsd: 0
    }
  };
  usageRecords.set(jobId, record);
  return record;
}

function recalculateTotals(record) {
  let llmTokens = 0;
  let ttsCharacters = 0;
  let imagesGenerated = 0;
  let videoClipsGenerated = 0;
  let sfxCuesCount = 0;
  let audioSeconds = 0;
  let renderDurationSeconds = 0;
  let totalLatencyMs = 0;
  let estimatedCostUsd = 0;
  let reportedCostUsd = 0;

  for (const step of Object.values(record.steps)) {
    llmTokens += Number(step.metrics?.llmTokens || 0);
    ttsCharacters += Number(step.metrics?.ttsCharacters || 0);
    imagesGenerated += Number(step.metrics?.imagesGenerated || 0);
    videoClipsGenerated += Number(step.metrics?.videoClipsGenerated || 0);
    sfxCuesCount += Number(step.metrics?.sfxCuesCount || 0);
    audioSeconds += Number(step.metrics?.audioSeconds || 0);
    renderDurationSeconds += Number(step.metrics?.renderDurationSeconds || 0);
    totalLatencyMs += Number(step.telemetry?.latencyMs || 0);

    if (
      typeof step.reportedCostUsd === 'number' &&
      !Number.isNaN(step.reportedCostUsd)
    ) {
      reportedCostUsd += step.reportedCostUsd;
    }
    estimatedCostUsd += Number(step.estimatedCostUsd || 0);
  }

  record.totals = {
    llmTokens,
    ttsCharacters,
    imagesGenerated,
    videoClipsGenerated,
    sfxCuesCount,
    audioSeconds: Number(audioSeconds.toFixed(2)),
    renderDurationSeconds: Number(renderDurationSeconds.toFixed(2)),
    totalLatencyMs,
    estimatedCostUsd: roundCost(estimatedCostUsd),
    reportedCostUsd: roundCost(reportedCostUsd),
    finalCostUsd: roundCost(
      reportedCostUsd > 0 ? reportedCostUsd : estimatedCostUsd
    )
  };
  record.updatedAt = new Date().toISOString();
}

function recordStepUsage(jobId, stepName, rawUsage = {}, meta = {}) {
  const record = usageRecords.get(jobId) || initJobUsage(jobId, meta);
  const rates = resolveEffectiveRates(rawUsage.rates || meta.rates || {});

  const llmTokens = Number(rawUsage.llmTokens || rawUsage.totalTokens || 0);
  const ttsCharacters = Number(
    rawUsage.ttsCharacters || rawUsage.characters || 0
  );
  const imagesGenerated = Number(rawUsage.imagesGenerated || 0);
  const videoClipsGenerated = Number(rawUsage.videoClipsGenerated || 0);
  const sfxCuesCount = Number(rawUsage.sfxCuesCount || 0);
  const clipDurationSeconds = Number(rawUsage.clipDurationSeconds || 0);
  const renderDurationSeconds = Number(rawUsage.renderDurationSeconds || 0);
  const audioSeconds = Number(rawUsage.audioSeconds || 0);
  const latencyMs = Number(rawUsage.latencyMs || 0);

  const fallbackClipSecs = USAGE_COST_DEFAULTS.defaultClipDurationSeconds ?? 5;

  const calculatedEstimate =
    (llmTokens / 1000) * rates.llmPer1kTokens +
    (ttsCharacters / 1000) * rates.ttsPer1kChars +
    imagesGenerated * rates.imagePerUnit +
    (videoClipsGenerated > 0
      ? (clipDurationSeconds > 0
          ? clipDurationSeconds
          : videoClipsGenerated * fallbackClipSecs) * rates.videoClipPerSecond
      : 0) +
    renderDurationSeconds * rates.renderPerSecond +
    (rawUsage.musicMixed ? rates.musicMixPerJob : 0) +
    sfxCuesCount * rates.sfxPerCue;

  const reportedCost =
    typeof rawUsage.costUsd === 'number'
      ? rawUsage.costUsd
      : typeof rawUsage.reportedCostUsd === 'number'
        ? rawUsage.reportedCostUsd
        : null;

  const finalEstimatedCostUsd = roundCost(
    typeof rawUsage.estimatedCostUsd === 'number'
      ? rawUsage.estimatedCostUsd
      : calculatedEstimate
  );

  const resolvedInputUnits =
    typeof rawUsage.inputUnits === 'number'
      ? rawUsage.inputUnits
      : typeof rawUsage.inputTokens === 'number'
        ? rawUsage.inputTokens
        : llmTokens || ttsCharacters || 0;

  const resolvedOutputUnits =
    typeof rawUsage.outputUnits === 'number'
      ? rawUsage.outputUnits
      : typeof rawUsage.outputTokens === 'number'
        ? rawUsage.outputTokens
        : imagesGenerated || videoClipsGenerated || 0;

  const usageTelemetry = buildUsageRecord({
    provider: rawUsage.provider || null,
    model: rawUsage.model || null,
    operation: stepName,
    latencyMs,
    inputUnits: resolvedInputUnits,
    outputUnits: resolvedOutputUnits,
    estimatedCostUsd: finalEstimatedCostUsd,
    requestId: rawUsage.requestId || null
  });

  record.steps[stepName] = {
    provider: rawUsage.provider || null,
    model: rawUsage.model || null,
    metrics: {
      llmTokens,
      ttsCharacters,
      imagesGenerated,
      videoClipsGenerated,
      sfxCuesCount,
      clipDurationSeconds,
      renderDurationSeconds,
      audioSeconds
    },
    estimatedCostUsd: finalEstimatedCostUsd,
    reportedCostUsd: reportedCost !== null ? roundCost(reportedCost) : null,
    telemetry: usageTelemetry,
    recordedAt: usageTelemetry.timestamp
  };

  recalculateTotals(record);
  return record;
}

function getJobUsage(jobId) {
  return usageRecords.get(jobId) || null;
}

function listAllUsage() {
  const jobs = Array.from(usageRecords.values());
  const grandTotalEstimatedUsd = roundCost(
    jobs.reduce((acc, j) => acc + (j.totals?.estimatedCostUsd || 0), 0)
  );
  const grandTotalReportedUsd = roundCost(
    jobs.reduce((acc, j) => acc + (j.totals?.reportedCostUsd || 0), 0)
  );
  const grandTotalFinalUsd = roundCost(
    jobs.reduce((acc, j) => acc + (j.totals?.finalCostUsd || 0), 0)
  );

  const byProduct = {};
  const byPlan = {};

  for (const job of jobs) {
    const prodKey = job.product || DEFAULT_PRODUCT_KEY;
    const planKey = job.userPlan || DEFAULT_PLAN_KEY;
    const cost = Number(job.totals?.finalCostUsd || 0);

    if (!byProduct[prodKey]) {
      byProduct[prodKey] = { jobs: 0, totalCostUsd: 0 };
    }
    byProduct[prodKey].jobs += 1;
    byProduct[prodKey].totalCostUsd = roundCost(
      byProduct[prodKey].totalCostUsd + cost
    );

    if (!byPlan[planKey]) {
      byPlan[planKey] = { jobs: 0, totalCostUsd: 0 };
    }
    byPlan[planKey].jobs += 1;
    byPlan[planKey].totalCostUsd = roundCost(byPlan[planKey].totalCostUsd + cost);
  }

  return {
    totalJobs: jobs.length,
    grandTotalEstimatedUsd,
    grandTotalReportedUsd,
    grandTotalFinalUsd,
    byProduct,
    byPlan,
    jobs
  };
}

function getStepCostUsd(step) {
  if (!step || typeof step !== 'object') return 0;
  if (
    typeof step.reportedCostUsd === 'number' &&
    !Number.isNaN(step.reportedCostUsd) &&
    step.reportedCostUsd > 0
  ) {
    return roundCost(step.reportedCostUsd);
  }
  return roundCost(step.estimatedCostUsd || 0);
}

function buildApiUsageBreakdown(jobUsageOrId) {
  const record =
    typeof jobUsageOrId === 'string'
      ? usageRecords.get(jobUsageOrId)
      : jobUsageOrId;

  const steps =
    record?.steps && typeof record.steps === 'object' ? record.steps : {};

  const scriptStep = steps.script_generation || null;
  const audioStep = steps.audio_synthesis || null;
  const visualStep = steps.visual_generation || null;
  const motionStep = steps.motion_generation || null;
  const sttStep = steps.audio_transcription || steps.stt || null;

  const llmCost = getStepCostUsd(scriptStep);
  const ttsCost = getStepCostUsd(audioStep);
  const imageCost = getStepCostUsd(visualStep);
  const motionCost = getStepCostUsd(motionStep);
  const sttCost = getStepCostUsd(sttStep);

  const totalApiCostUsd = roundCost(
    llmCost + ttsCost + imageCost + motionCost + sttCost
  );

  const sttSeconds = Number(sttStep?.metrics?.audioSeconds || 0);

  return {
    currency: USAGE_COST_DEFAULTS.currency || 'USD',
    ffmpegIncluded: false,
    byApi: {
      llm: {
        provider: scriptStep?.provider || null,
        model: scriptStep?.model || null,
        tokens: Number(scriptStep?.metrics?.llmTokens || 0),
        costUsd: llmCost
      },
      tts: {
        provider: audioStep?.provider || null,
        model: audioStep?.model || null,
        characters: Number(audioStep?.metrics?.ttsCharacters || 0),
        costUsd: ttsCost
      },
      image: {
        provider: visualStep?.provider || null,
        model: visualStep?.model || null,
        images: Number(visualStep?.metrics?.imagesGenerated || 0),
        costUsd: imageCost
      },
      motion: {
        provider: motionStep?.provider || null,
        model: motionStep?.model || null,
        clips: Number(motionStep?.metrics?.videoClipsGenerated || 0),
        tokens: Number(motionStep?.metrics?.llmTokens || 0),
        costUsd: motionCost
      },
      stt: {
        provider: sttStep?.provider || null,
        model: sttStep?.model || null,
        minutes: Number((sttSeconds / 60).toFixed(2)),
        costUsd: sttCost
      }
    },
    totalApiCostUsd,
    totalEstimatedCostUsd: totalApiCostUsd
  };
}

module.exports = {
  initJobUsage,
  recordStepUsage,
  getJobUsage,
  listAllUsage,
  resolveEffectiveRates,
  buildApiUsageBreakdown
};
