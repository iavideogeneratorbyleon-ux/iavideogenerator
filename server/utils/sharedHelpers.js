// server/utils/sharedHelpers.js
const { GLOBALS } = require('../config/globals');

const SHARED_HELPER_DEFAULTS = {
  defaultDecimals: GLOBALS?.SHARED_HELPER_DEFAULTS?.defaultDecimals ?? 2,
  maxDecimals: GLOBALS?.SHARED_HELPER_DEFAULTS?.maxDecimals ?? 6,
  defaultKeyFallback: GLOBALS?.SHARED_HELPER_DEFAULTS?.defaultKeyFallback || 'default',
  defaultPlanKey:
    GLOBALS?.SHARED_HELPER_DEFAULTS?.defaultPlanKey ||
    (GLOBALS?.PLAN_POLICIES && Object.keys(GLOBALS.PLAN_POLICIES)[0]) ||
    'free_trial',
  defaultOperationLabel:
    GLOBALS?.SHARED_HELPER_DEFAULTS?.defaultOperationLabel || 'external_call',
  retry: {
    maxRetries:
      GLOBALS?.RETRY_DEFAULTS?.maxRetries ??
      GLOBALS?.SHARED_HELPER_DEFAULTS?.retry?.maxRetries ??
      3,
    baseDelayMs:
      GLOBALS?.RETRY_DEFAULTS?.baseDelayMs ??
      GLOBALS?.SHARED_HELPER_DEFAULTS?.retry?.baseDelayMs ??
      800,
    timeoutMs:
      GLOBALS?.RETRY_DEFAULTS?.timeoutMs ??
      GLOBALS?.SHARED_HELPER_DEFAULTS?.retry?.timeoutMs ??
      30000,
    backoffMultiplier:
      GLOBALS?.RETRY_DEFAULTS?.backoffMultiplier ??
      GLOBALS?.SHARED_HELPER_DEFAULTS?.retry?.backoffMultiplier ??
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
  Array.isArray(GLOBALS?.TEXT_SANITIZATION_RULES) &&
  GLOBALS.TEXT_SANITIZATION_RULES.length > 0
    ? GLOBALS.TEXT_SANITIZATION_RULES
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

function sanitizePlainText(text = '') {
  if (!text || typeof text !== 'string') return '';

  const formatted = TEXT_REPLACEMENT_RULES.reduce((acc, rule) => {
    if (!rule?.pattern || typeof rule.replacement !== 'string') return acc;
    return acc.replace(rule.pattern, rule.replacement);
  }, text);

  return formatted.trim();
}

function resolvePlanPolicy(userPlan = SHARED_HELPER_DEFAULTS.defaultPlanKey) {
  const policies = GLOBALS?.PLAN_POLICIES || {};
  const defaultPlan = SHARED_HELPER_DEFAULTS.defaultPlanKey;
  const key = normalizeKey(userPlan, {}, policies, defaultPlan);
  return policies[key] || policies[defaultPlan] || {};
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
  sanitizePlainText,
  resolvePlanPolicy,
  buildUsageRecord,
  retryWithBackoff
};
