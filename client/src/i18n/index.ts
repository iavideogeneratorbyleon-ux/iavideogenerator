import { DEFAULT_INTERFACE_LOCALE, isPublicInterfaceLocale, type PublicInterfaceLocale } from './locales';
import { en, type TranslationDictionary } from './en';
import { es } from './es';

export const TRANSLATIONS: Record<PublicInterfaceLocale, TranslationDictionary> = {
  en,
  es
};

export function getTranslations(language: PublicInterfaceLocale = DEFAULT_INTERFACE_LOCALE): TranslationDictionary {
  return TRANSLATIONS[isPublicInterfaceLocale(language) ? language : DEFAULT_INTERFACE_LOCALE];
}

export function getAuthError(language: PublicInterfaceLocale, code: unknown): string | undefined {
  const messages = getTranslations(language).auth;
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(messages, code)
    ? messages[code as keyof typeof messages]
    : undefined;
}

export function getCatalogText(
  language: PublicInterfaceLocale,
  group: "visualFormats" | "visualFormatDescriptions" | "musicMoods" | "voiceProfiles" | "generationModes",
  key: string,
  fallback: string
): string {
  const entries: Readonly<Record<string, string>> = getTranslations(language).uiText[group];
  return Object.prototype.hasOwnProperty.call(entries, key) ? entries[key] : fallback;
}

export { useTranslation } from '../hooks/useTranslations';
export { en, es, type TranslationDictionary };
