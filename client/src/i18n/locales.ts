export const INTERFACE_LOCALES = {
  en: { publicEnabled: true, dateLocale: 'en-US' },
  es: { publicEnabled: true, dateLocale: 'es-MX' },
  it: { publicEnabled: false, dateLocale: 'it' },
  de: { publicEnabled: false, dateLocale: 'de' },
  fr: { publicEnabled: false, dateLocale: 'fr' },
  pt: { publicEnabled: false, dateLocale: 'pt' },
} as const;

export type InterfaceLocale = keyof typeof INTERFACE_LOCALES;
export type PublicInterfaceLocale = {
  [Locale in InterfaceLocale]: (typeof INTERFACE_LOCALES)[Locale]['publicEnabled'] extends true ? Locale : never;
}[InterfaceLocale];

export const DEFAULT_INTERFACE_LOCALE: PublicInterfaceLocale = 'en';

export function isPublicInterfaceLocale(value: unknown): value is PublicInterfaceLocale {
  return typeof value === 'string' &&
    Object.hasOwn(INTERFACE_LOCALES, value) &&
    INTERFACE_LOCALES[value as InterfaceLocale].publicEnabled;
}

export const PUBLIC_INTERFACE_LOCALES = Object.keys(INTERFACE_LOCALES).filter(isPublicInterfaceLocale);

export function nextPublicInterfaceLocale(locale: PublicInterfaceLocale): PublicInterfaceLocale {
  return PUBLIC_INTERFACE_LOCALES[(PUBLIC_INTERFACE_LOCALES.indexOf(locale) + 1) % PUBLIC_INTERFACE_LOCALES.length];
}
