import catalog from '../../../server/config/studioLiteSubtitles.json';
import { en, es } from '../i18n';
import { type PlanKey } from './plans';

type SubtitleStyleId = keyof typeof catalog.styles;
type ChoiceId = keyof typeof catalog.choices;
type GroupId = keyof typeof catalog.groups;

function isChoice(id: string): id is ChoiceId {
  return Object.hasOwn(catalog.choices, id);
}

function isLegacyStyle(id: string): id is SubtitleStyleId {
  return Object.hasOwn(catalog.styles, id);
}

export function isStudioLiteSubtitleAvailable(id: string, plan: PlanKey) {
  if (isChoice(id)) return !catalog.choices[id].paidOnly || plan !== 'free_trial';
  return plan !== 'free_trial' && isLegacyStyle(id);
}

export function getStudioLiteSubtitleLabel(id: string, language: 'en' | 'es') {
  const t = language === 'en' ? en : es;
  if (isChoice(id)) return t.uiText.wizardStep3.subtitleChoices[id].label;
  if (isLegacyStyle(id)) return t.subtitleStyles[id].label;
  return t.uiText.wizardStep3.chooseSubtitleOption;
}

export function getStudioLiteSubtitlePreview(id: string, preset: string) {
  if (isLegacyStyle(id)) return { style: catalog.styles[id], treatment: 'plain', accent: undefined };
  if (!isChoice(id)) return null;
  const choice = catalog.choices[id];
  if (!('styleIndex' in choice)) return null;
  const group = Object.hasOwn(catalog.groups, preset) ? preset as GroupId : 'default';
  const style = catalog.styles[catalog.groups[group][choice.styleIndex] as SubtitleStyleId];
  const box = choice.styleIndex === 0 && Object.hasOwn(catalog.baseBoxes, preset)
    ? catalog.styles[catalog.baseBoxes[preset as keyof typeof catalog.baseBoxes] as SubtitleStyleId]
    : null;
  return {
    style: box ? { ...style, showBox: box.showBox, boxRgba: box.boxRgba } : style,
    treatment: choice.treatment,
    accent: choice.treatment === 'plain' ? undefined :
      catalog.styles[catalog.accentStyles[group] as SubtitleStyleId].rgba
  };
}

export const STUDIO_LITE_SUBTITLE_CHOICES = Object.keys(catalog.choices) as ChoiceId[];
