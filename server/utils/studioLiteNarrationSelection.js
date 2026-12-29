const modeAliases = require('../config/studioLiteNarrationModes.json');

function normalizeStudioLiteNarrationMode(value) {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return Object.keys(modeAliases).find(mode => mode === key || modeAliases[mode].includes(key));
}

function violation(field, code, reason) {
  return Object.assign(new Error(reason), {
    code: 'PLAN_POLICY_VIOLATION', statusCode: 403, violations: [{ field, code, reason }]
  });
}

function selectConsistent(values, normalize, field) {
  const choices = new Set();
  for (const value of values) {
    if (value == null) continue;
    const choice = normalize(value);
    if (choice === undefined) throw violation(field, 'STUDIO_LITE_NARRATION_INVALID', `Invalid ${field}.`);
    choices.add(choice);
  }
  if (choices.size > 1) throw violation(field, 'STUDIO_LITE_NARRATION_CONFLICT', `Conflicting ${field} values.`);
  return choices.values().next().value;
}

function resolveStudioLiteNarrationSelection(payload, policy) {
  const scopes = [payload, payload.userInputs, payload.videoConfig, payload.meta, payload.settings];
  const collect = (...keys) => scopes.flatMap(scope => keys.map(key => scope?.[key]));
  const chooseText = value => typeof value === 'string' ? value.trim() : undefined;
  const opening = payload.settings?.narration?.opening;
  const closing = payload.settings?.narration?.closing;
  const blockMode = social => value => {
    const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (key === 'narration') return key;
    if (key === social) return 'hook_and_cta';
    return normalizeStudioLiteNarrationMode(value);
  };
  const introMode = selectConsistent([...collect('openingMode', 'hookMode'), opening?.mode],
    blockMode('hook_social'), 'openingMode');
  const outroMode = selectConsistent([...collect('closingMode', 'ctaMode'), closing?.mode],
    blockMode('social_cta'), 'closingMode');
  const hook = selectConsistent([...collect('customNarrationHook', 'introHookText', 'hook', 'customHook'), opening?.text],
    chooseText, 'customHook') ?? '';
  const cta = selectConsistent([...collect('customOutroCta', 'outroText', 'cta', 'customOutro'), closing?.text],
    chooseText, 'customOutroCta') ?? '';
  const declared = selectConsistent(collect('narrationMode'), normalizeStudioLiteNarrationMode, 'narrationMode');
  const usesCustom = hook || cta || introMode === 'custom' || outroMode === 'custom';
  const structure = block => block === 'narration' ? 'hook_and_cta' : block;
  const mode = declared ?? (usesCustom ? 'custom' : structure(introMode ?? outroMode));

  const fieldMatches = (block, text) => !block || structure(block) === mode ||
    (mode === 'custom' && !text && block === 'continuous');
  if ((usesCustom && mode !== 'custom') || !fieldMatches(introMode, hook) || !fieldMatches(outroMode, cta)) {
    throw violation('narrationMode', 'STUDIO_LITE_NARRATION_CONFLICT', 'The Hook or CTA conflicts with the selected narration mode.');
  }
  if (mode === 'custom' && (!policy.allowCustom || (cta && !policy.allowCta))) {
    throw violation('narrationMode', 'STUDIO_LITE_NARRATION_NOT_ALLOWED', 'Custom Hook & CTA is unavailable on this plan.');
  }
  if (mode === 'custom' && !hook && !cta) {
    throw violation('narrationMode', 'STUDIO_LITE_NARRATION_EMPTY', 'Enter a custom Hook, CTA, or both.');
  }
  if (hook.length > policy.hookLimit) {
    throw violation('customHook', 'PLAN_CUSTOM_HOOK_TOO_LONG', 'The custom Hook exceeds the plan character limit.');
  }
  if (cta.length > policy.ctaLimit) {
    throw violation('customOutroCta', 'PLAN_CUSTOM_OUTRO_TOO_LONG', 'The custom CTA exceeds the plan character limit.');
  }
  function effective(block, text) {
    if (mode === 'custom') return text ? 'custom' : 'none';
    if (mode === 'continuous') return 'none';
    if (mode === 'hook_and_cta') return block === 'narration' ? block : 'auto';
  }
  return { mode, openingMode: effective(introMode, hook), closingMode: effective(outroMode, cta), hook, cta };
}

module.exports = { normalizeStudioLiteNarrationMode, resolveStudioLiteNarrationSelection };
