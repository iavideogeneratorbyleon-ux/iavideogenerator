// server/utils/sharedHelpers.js
const {
  SHARED_HELPER_DEFAULTS: GLOBAL_SHARED_HELPER_DEFAULTS,
  RETRY_DEFAULTS,
  PLAN_POLICIES,
  TEXT_SANITIZATION_RULES: GLOBAL_TEXT_SANITIZATION_RULES,
  MEDIA_MODE_ALIASES,
  RESOLUTION_DIMENSIONS,
  RENDER_DEFAULTS
} = require('../config/globals');

const SHARED_HELPER_DEFAULTS = {
  defaultDecimals: GLOBAL_SHARED_HELPER_DEFAULTS?.defaultDecimals ?? 2,
  maxDecimals: GLOBAL_SHARED_HELPER_DEFAULTS?.maxDecimals ?? 6,
  defaultKeyFallback:
    GLOBAL_SHARED_HELPER_DEFAULTS?.defaultKeyFallback || 'default',
  defaultPlanKey:
    GLOBAL_SHARED_HELPER_DEFAULTS?.defaultPlanKey ||
    (PLAN_POLICIES && Object.keys(PLAN_POLICIES)[0]) ||
    'free_trial',
  defaultOperationLabel:
    GLOBAL_SHARED_HELPER_DEFAULTS?.defaultOperationLabel || 'external_call',
  retry: {
    maxRetries:
      RETRY_DEFAULTS?.maxRetries ??
      GLOBAL_SHARED_HELPER_DEFAULTS?.retry?.maxRetries ??
      3,
    baseDelayMs:
      RETRY_DEFAULTS?.baseDelayMs ??
      GLOBAL_SHARED_HELPER_DEFAULTS?.retry?.baseDelayMs ??
      800,
    timeoutMs:
      RETRY_DEFAULTS?.timeoutMs ??
      GLOBAL_SHARED_HELPER_DEFAULTS?.retry?.timeoutMs ??
      30000,
    backoffMultiplier:
      RETRY_DEFAULTS?.backoffMultiplier ??
      GLOBAL_SHARED_HELPER_DEFAULTS?.retry?.backoffMultiplier ??
      2
  }
};

const DEFAULT_TEXT_REPLACEMENTS = [
  { pattern: /\s+/g, replacement: ' ' },
  { pattern: /\b(\d+)\s*min\b/gi, replacement: '$1 minutes' },
  { pattern: /\b(\d+)\s*mins\b/gi, replacement: '$1 minutes' },
  { pattern: /\b(\d+)\s*hrs?\b/gi, replacement: '$1 hours' },
  { pattern: /&/g, replacement: ' and ' },
  { pattern: /%/g, replacement: ' percent' },
  { pattern: /\$(\d+)/g, replacement: '$1 dollars' }
];

const TEXT_REPLACEMENT_RULES =
  Array.isArray(GLOBAL_TEXT_SANITIZATION_RULES) &&
  GLOBAL_TEXT_SANITIZATION_RULES.length > 0
    ? GLOBAL_TEXT_SANITIZATION_RULES
    : DEFAULT_TEXT_REPLACEMENTS;

function clampNumber(
  value,
  min,
  max,
  fallbackOrDecimals = SHARED_HELPER_DEFAULTS.defaultDecimals
) {
  const maxDecimals = SHARED_HELPER_DEFAULTS.maxDecimals;
  const resolveDecimals = (candidate) =>
    typeof candidate === 'number' &&
    Number.isInteger(candidate) &&
    candidate >= 0 &&
    candidate <= maxDecimals
      ? candidate
      : SHARED_HELPER_DEFAULTS.defaultDecimals;

  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    const fallbackNum = Number(fallbackOrDecimals);
    if (!Number.isNaN(fallbackNum) && Number.isFinite(fallbackNum)) {
      return Number(
        Math.min(max, Math.max(min, fallbackNum)).toFixed(
          SHARED_HELPER_DEFAULTS.defaultDecimals
        )
      );
    }
    return min;
  }

  const decimals = resolveDecimals(fallbackOrDecimals);
  return Number(Math.min(max, Math.max(min, num)).toFixed(decimals));
}

function ensurePayloadResolvedParams(payload = {}, adminOverrides = {}) {
  const base = payload && typeof payload === 'object' ? { ...payload } : {};
  const candidatePlan =
    base?.canonicalContext?.plan ||
    base?.meta?.userPlan ||
    base?.userPlan ||
    base?.plan ||
    SHARED_HELPER_DEFAULTS.defaultPlanKey;
  const planPolicy = resolvePlanPolicy(candidatePlan);

  let buildJobSettingsFn = null;
  try {
    ({ buildJobSettings: buildJobSettingsFn } = require('../config/params/buildJobSettings'));
  } catch (err) {
    buildJobSettingsFn = null;
  }

  const resolvedParams =
    base.resolvedParams && typeof base.resolvedParams === 'object'
      ? base.resolvedParams
      : typeof buildJobSettingsFn === 'function'
        ? buildJobSettingsFn({ ...base, adminOverrides }, planPolicy)
        : {};
  return { ...base, resolvedParams };
}

const VALID_USER_INPUT_MODES = Object.freeze(['idea', 'custom_script']);

function resolveUserInputMode(rawMode, { allowCustomScript = true, fallback = 'idea' } = {}) {
  const safeFallback = VALID_USER_INPUT_MODES.includes(fallback) ? fallback : 'idea';
  const candidate = typeof rawMode === 'string' ? rawMode.trim() : '';
  const mode = VALID_USER_INPUT_MODES.includes(candidate) ? candidate : safeFallback;

  if (mode === 'custom_script' && !allowCustomScript) {
    return 'idea';
  }

  return mode;
}

function normalizeKey(
  rawValue,
  aliases = {},
  catalog = {},
  fallback = SHARED_HELPER_DEFAULTS.defaultKeyFallback
) {
  if (!rawValue || typeof rawValue !== 'string') {
    return fallback;
  }

  const cleaned = rawValue.trim().toLowerCase().replace(/\s+/g, '_');
  const aliased =
    aliases[cleaned] ||
    aliases[cleaned.replace(/_/g, '-')] ||
    aliases[cleaned.replace(/-/g, '_')] ||
    cleaned;

  if (catalog && Object.prototype.hasOwnProperty.call(catalog, aliased)) {
    return aliased;
  }

  return fallback;
}

function normalizeMediaMode(
  rawMode,
  fallback = RENDER_DEFAULTS?.defaultMediaMode || 'static_only'
) {
  if (!rawMode || typeof rawMode !== 'string') {
    return fallback;
  }
  const cleaned = rawMode.trim().toLowerCase().replace(/\s+/g, '_');
  const aliases = MEDIA_MODE_ALIASES || {};
  return (
    aliases[cleaned] || aliases[cleaned.replace(/-/g, '_')] || cleaned || fallback
  );
}

function isVideoClipMode(modeKey = '') {
  const normalized = normalizeMediaMode(modeKey, '');
  return (
    modeKey === 'video_clip' ||
    modeKey === 'short_video_clips' ||
    normalized === 'short_video_clips'
  );
}

function getAspectDimensions(
  aspectRatio = RENDER_DEFAULTS?.defaultAspectRatio || '9:16',
  resolution = RENDER_DEFAULTS?.defaultResolution || '720p'
) {
  const dimsByRatio =
    RESOLUTION_DIMENSIONS?.[aspectRatio] || RESOLUTION_DIMENSIONS?.['9:16'] || {};
  const dims =
    dimsByRatio?.[resolution] ||
    dimsByRatio?.['720p'] || { width: 720, height: 1280 };

  return {
    aspectRatio,
    resolution,
    width: dims.width,
    height: dims.height
  };
}

function resolvePlanPolicy(userPlan = SHARED_HELPER_DEFAULTS.defaultPlanKey) {
  const policies = PLAN_POLICIES || {};
  const defaultPlan = SHARED_HELPER_DEFAULTS.defaultPlanKey;
  const key = normalizeKey(userPlan, {}, policies, defaultPlan);
  return policies[key] || policies[defaultPlan] || {};
}

function ensurePayloadResolvedParams(payload = {}, adminOverrides = {}) {
  const base = payload && typeof payload === 'object' ? { ...payload } : {};
  const candidatePlan =
    base?.canonicalContext?.plan ||
    base?.meta?.userPlan ||
    base?.userPlan ||
    base?.plan ||
    SHARED_HELPER_DEFAULTS.defaultPlanKey;
  const planPolicy = resolvePlanPolicy(candidatePlan);

  const resolvedParams =
    base.resolvedParams && typeof base.resolvedParams === 'object'
      ? base.resolvedParams
      : typeof buildJobSettings === 'function'
        ? buildJobSettings({ ...base, adminOverrides }, planPolicy)
        : {};
  return { ...base, resolvedParams };
}

function sanitizePlainText(text = '') {
  if (!text || typeof text !== 'string') return '';

  const formatted = TEXT_REPLACEMENT_RULES.reduce((acc, rule) => {
    if (!rule?.pattern || typeof rule.replacement !== 'string') return acc;
    return acc.replace(rule.pattern, rule.replacement);
  }, text);

  return formatted.trim();
}

function buildUsageRecord({
  provider,
  model,
  operation,
  latencyMs = 0,
  inputUnits = 0,
  outputUnits = 0,
  estimatedCostUsd = 0,
  requestId = null,
  extra = {}
}) {
  return {
    provider,
    model,
    operation,
    latencyMs: Number(latencyMs) || 0,
    inputUnits: Number(inputUnits) || 0,
    outputUnits: Number(outputUnits) || 0,
    estimatedCostUsd: Number(estimatedCostUsd) || 0,
    requestId: requestId || null,
    timestamp: new Date().toISOString(),
    ...extra
  };
}

async function retryWithBackoff(
  fn,
  {
    maxRetries = SHARED_HELPER_DEFAULTS.retry.maxRetries,
    baseDelayMs = SHARED_HELPER_DEFAULTS.retry.baseDelayMs,
    timeoutMs = SHARED_HELPER_DEFAULTS.retry.timeoutMs,
    label = SHARED_HELPER_DEFAULTS.defaultOperationLabel
  } = {}
) {
  const startAll = Date.now();
  let lastError = null;
  const backoffMultiplier = SHARED_HELPER_DEFAULTS.retry.backoffMultiplier;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const attemptStart = Date.now();

    try {
      const result = await fn({ attempt, signal: controller.signal });
      clearTimeout(timeoutId);
      return {
        result,
        attempts: attempt,
        latencyMs: Date.now() - startAll
      };
    } catch (error) {
      clearTimeout(timeoutId);
      lastError = error;
      const elapsed = Date.now() - attemptStart;

      if (attempt < maxRetries) {
        const waitMs = baseDelayMs * Math.pow(backoffMultiplier, attempt - 1);
        console.warn(
          `⚠️ [${label}] Intento ${attempt}/${maxRetries} fallido tras ${elapsed}ms (${error.message}). Reintentando en ${waitMs}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  throw lastError || new Error(`[${label}] Falló tras ${maxRetries} intentos.`);
}

module.exports = {
  clampNumber,
  normalizeKey,
  normalizeMediaMode,
  isVideoClipMode,
  getAspectDimensions,
  ensurePayloadResolvedParams,
  sanitizePlainText,
  resolvePlanPolicy,
  buildUsageRecord,
  retryWithBackoff,
  resolveUserInputMode
};
