import catalog from '../../../server/config/studioLiteSubtitles.json';
import { en, es } from '../i18n';

type SubtitleStyleId = keyof typeof catalog.styles;

export function isStudioLiteSubtitleStyle(id: string): id is SubtitleStyleId {
  return Object.prototype.hasOwnProperty.call(catalog.styles, id);
}

export function getStudioLiteSubtitleOption(id: SubtitleStyleId) {
  return {
    ...catalog.styles[id],
    id,
    label: { en: en.subtitleStyles[id].label, es: es.subtitleStyles[id].label },
    description: { en: en.subtitleStyles[id].description, es: es.subtitleStyles[id].description }
  };
}

export function getStudioLiteSubtitleOptions(presetId: string) {
  const preset = presetId.trim().toLowerCase();
  const ids: string[] = Object.prototype.hasOwnProperty.call(catalog.groups, preset)
    ? catalog.groups[preset as keyof typeof catalog.groups]
    : catalog.groups.default;
  return ids.filter(isStudioLiteSubtitleStyle).map(getStudioLiteSubtitleOption);
}
