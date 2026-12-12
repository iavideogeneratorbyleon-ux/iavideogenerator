import { type SupportedLanguage } from '../types/common';
import { en, type TranslationDictionary } from './en';
import { es } from './es';

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  es
};

export function getTranslations(language: SupportedLanguage = 'en'): TranslationDictionary {
  return TRANSLATIONS[language] || en;
}

export function getAuthError(language: SupportedLanguage, code: unknown): string | undefined {
  const messages = getTranslations(language).auth;
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(messages, code)
    ? messages[code as keyof typeof messages]
    : undefined;
}

export function getCatalogText(
  language: SupportedLanguage,
  group: "visualFormats" | "visualFormatDescriptions" | "musicMoods" | "voiceProfiles" | "generationModes",
  key: string,
  fallback: string
): string {
  const entries: Readonly<Record<string, string>> = getTranslations(language).uiText[group];
  return Object.prototype.hasOwnProperty.call(entries, key) ? entries[key] : fallback;
}

export { useTranslation } from '../hooks/useTranslations';
export { en, es, type TranslationDictionary };
