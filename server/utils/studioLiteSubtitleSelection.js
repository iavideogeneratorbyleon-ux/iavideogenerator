const { choices, groups, styles, accentStyles, baseBoxes } = require('../config/studioLiteSubtitles.json');

function selectStudioLiteSubtitles(input, plan) {
  const { settings, videoConfig, userInputs, meta, subtitles } = input;
  const stylesRequested = [
    subtitles?.styleKey, settings?.subtitles?.styleKey, videoConfig?.subtitles?.styleKey,
    userInputs?.subtitleStyleKey, input.subtitleStyle, videoConfig?.subtitleStyle, meta?.subtitleStyle
  ].filter(value => value != null);
  const styleKey = stylesRequested[0] ?? 'auto';
  const choice = Object.hasOwn(choices, styleKey) ? choices[styleKey] : null;
  const legacy = typeof styleKey === 'string' && Object.hasOwn(styles, styleKey);
  if (typeof styleKey !== 'string' || (!choice && !legacy) || stylesRequested.some(value => value !== styleKey) ||
      (plan === 'free_trial' && (choice?.paidOnly || legacy))) {
    const reason = 'Choose a subtitle option available on your plan.';
    throw Object.assign(new Error(reason), {
      code: 'PLAN_POLICY_VIOLATION', statusCode: 403,
      violations: [{ field: 'subtitleStyle', code: 'PLAN_SUBTITLE_STYLE_NOT_ALLOWED', reason }]
    });
  }
  const enabled = styleKey !== 'none' && ![
    subtitles?.enabled, settings?.subtitles?.enabled, input.subtitlesEnabled,
    videoConfig?.subtitlesEnabled, videoConfig?.subtitles?.enabled,
    videoConfig?.subtitles, userInputs?.subtitles
  ].includes(false);
  return { enabled, styleKey, burnIn: true };
}

function resolveStudioLiteSubtitleProfile(preset, selection) {
  if (!selection.enabled) return { treatment: 'off', styleKey: 'none' };
  const { styleKey } = selection;
  if (!Object.hasOwn(choices, styleKey)) return { treatment: 'plain', styleKey };
  const choice = choices[styleKey];
  const group = Object.hasOwn(groups, preset) ? groups[preset] : groups.default;
  const accentStyle = Object.hasOwn(accentStyles, preset) ? accentStyles[preset] : accentStyles.default;
  const baseBox = choice.styleIndex === 0 && Object.hasOwn(baseBoxes, preset)
    ? styles[baseBoxes[preset]] : null;
  return {
    treatment: choice.treatment,
    styleKey: group[choice.styleIndex],
    styleOverrides: baseBox ? { showBox: baseBox.showBox, boxRgba: baseBox.boxRgba } : null,
    accentRgba: choice.treatment === 'plain' ? undefined : styles[accentStyle].rgba
  };
}

module.exports = { selectStudioLiteSubtitles, resolveStudioLiteSubtitleProfile };
