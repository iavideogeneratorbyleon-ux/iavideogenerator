import { de } from './de';
import { en, type TranslationDictionary } from './en';
import { es } from './es';
import { fr } from './fr';
import { it } from './it';
import type { InterfaceLocale } from './locales';
import { pt } from './pt';

// Import only from isolated localization verification or internal tooling.
export const INTERNAL_DICTIONARIES: Readonly<Record<InterfaceLocale, TranslationDictionary>> = {
  en, es, it, de, fr, pt,
};
