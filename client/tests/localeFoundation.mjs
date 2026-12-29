import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { LanguageProvider } from '../src/context/LanguageContext.tsx';
import { getTranslations } from '../src/i18n/index.ts';
import { INTERNAL_DICTIONARIES } from '../src/i18n/internal.ts';
import itSource from '../src/i18n/it.ts?raw';
import deSource from '../src/i18n/de.ts?raw';
import frSource from '../src/i18n/fr.ts?raw';
import ptSource from '../src/i18n/pt.ts?raw';
import {
  INTERFACE_LOCALES,
  PUBLIC_INTERFACE_LOCALES,
  isPublicInterfaceLocale,
  nextPublicInterfaceLocale,
} from '../src/i18n/locales.ts';
import { loadWizardState, saveWizardState } from '../src/components/wizard/wizardStorage.ts';
import { isProductionLanguage } from '../src/types/common.ts';

function flatten(dictionary, prefix = '') {
  return Object.fromEntries(Object.entries(dictionary).flatMap(([key, value]) => {
    const path = prefix + key;
    return typeof value === 'string' ? [[path, value]] : Object.entries(flatten(value, path + '.'));
  }));
}

function placeholders(text) {
  return (text.match(/\{[^{}]+\}/g) ?? []).sort();
}

test('all six dictionaries match the English keys and placeholder occurrences', () => {
  const english = flatten(INTERNAL_DICTIONARIES.en);
  assert.deepEqual(Object.keys(INTERNAL_DICTIONARIES), Object.keys(INTERFACE_LOCALES));
  for (const [locale, dictionary] of Object.entries(INTERNAL_DICTIONARIES)) {
    const entries = flatten(dictionary);
    assert.deepEqual(Object.keys(entries).sort(), Object.keys(english).sort(), locale);
    for (const [path, value] of Object.entries(entries)) {
      assert.deepEqual(placeholders(value), placeholders(english[path]), locale + ' ' + path);
      assert.ok(value.trim().length || !english[path].trim().length, locale + ' ' + path);
    }
  }
});

// Identical terms require an explicit path-level exception, even when their values
// are shared marketing labels, brand names, technical notation or native cognates.
const sharedInvariants = [
  'common.appName', 'common.proBadge', 'landing.faq.eyebrow', 'nav.studioLite',
  'plans.pro', 'studioLite.title', 'uiText.authModal.youExampleCom', 'uiText.musicMoods.noir',
  'uiText.upgrateModal.pro', 'uiText.visualFormats.anime', 'uiText.visualFormats.manga',
  'uiText.wizardContainer.cempaStudioLite', 'uiText.wizardPlanConfig.pro',
  'uiText.wizardStep1.reelsTiktokShorts', 'uiText.wizardStep1.s', 'uiText.wizardStep4.auto',
];
const localeInvariants = {
  it: [
    'nav.home', 'uiText.authModal.cempaAiAccount', 'uiText.authModal.password',
    'uiText.generationModes.idea', 'uiText.musicMoods.thriller', 'uiText.musicMoods.versatile',
    'uiText.upgrateModal.perVideo', 'uiText.upgrateModal.studio', 'uiText.wizardStep4.standard',
  ],
  de: [
    'uiText.musicMoods.emotional', 'uiText.musicMoods.humor', 'uiText.musicMoods.thriller',
    'uiText.musicMoods.warm', 'uiText.upgrateModal.studio', 'uiText.visualFormats.comic',
    'uiText.voiceProfiles.flexible_warm', 'uiText.wizardStep3.hybrid', 'uiText.wizardStep4.standard',
  ],
  fr: [
    'uiText.musicMoods.biographies', 'uiText.musicMoods.direct', 'uiText.musicMoods.intense',
    'uiText.musicMoods.minimal', 'uiText.musicMoods.nature', 'uiText.musicMoods.science',
    'uiText.musicMoods.suspense', 'uiText.musicMoods.thriller', 'uiText.upgrateModal.flexible',
    'uiText.upgrateModal.studio', 'uiText.videoCard.mode', 'uiText.voiceProfiles.flexible_narrative',
    'uiText.wizardStep1.vertical', 'uiText.wizardStep4.standard', 'wizardContract.reviewText31',
  ],
  pt: [
    'uiText.musicMoods.humor', 'uiText.musicMoods.suspense', 'uiText.upgrateModal.popular',
    'uiText.wizardStep1.vertical', 'wizardContract.reviewText31',
  ],
};

function readExplicitDictionary(source, locale) {
  const file = source.match(/^import type \{ TranslationDictionary \} from '\.\/en';\s+(?:\/\/[^\n]*\n)*export const (\w+): TranslationDictionary = (\{[\s\S]*\});\s*$/);
  assert.equal(file?.[1], locale, locale + ' must export one literal dictionary with only a type import');
  return JSON.parse(file[2]);
}

test('internal dictionaries explicitly localize each key or match a reviewed invariant', () => {
  const english = flatten(INTERNAL_DICTIONARIES.en);
  for (const [locale, source] of Object.entries({ it: itSource, de: deSource, fr: frSource, pt: ptSource })) {
    const explicit = readExplicitDictionary(source, locale);
    assert.deepEqual(explicit, INTERNAL_DICTIONARIES[locale]);
    const entries = flatten(explicit);
    assert.deepEqual(Object.keys(entries).sort(), Object.keys(english).sort(), locale);
    const invariants = Object.keys(entries).filter(path => entries[path].trim() === english[path].trim());
    assert.deepEqual(invariants.sort(), [...sharedInvariants, ...localeInvariants[locale]].sort(), locale);
    console.log(locale + ' explicit=' + Object.keys(entries).length + ' localized=' +
      (Object.keys(entries).length - invariants.length) + ' invariant=' + invariants.length + ' inherited=0');
  }
});

test('explicit coverage rejects an inherited dictionary and computed text', () => {
  const start = "import type { TranslationDictionary } from './en';\nexport const it: TranslationDictionary = ";
  assert.throws(() => readExplicitDictionary(start + '{ ...en };', 'it'));
  assert.throws(() => readExplicitDictionary(start + '{ "common": "prefix" + text };', 'it'));
});

test('public locale lookup and toggle are restricted to EN and ES', () => {
  assert.deepEqual(PUBLIC_INTERFACE_LOCALES, ['en', 'es']);
  assert.equal(nextPublicInterfaceLocale('en'), 'es');
  assert.equal(nextPublicInterfaceLocale('es'), 'en');
  assert.equal(getTranslations('en'), INTERNAL_DICTIONARIES.en);
  assert.equal(getTranslations('es'), INTERNAL_DICTIONARIES.es);
  assert.equal(INTERFACE_LOCALES.en.dateLocale, 'en-US');
  assert.equal(INTERFACE_LOCALES.es.dateLocale, 'es-MX');
  for (const value of ['it', 'de', 'fr', 'pt', 'EN', 'es-MX', 'constructor', '__proto__', '', null]) {
    assert.equal(isPublicInterfaceLocale(value), false);
    assert.equal(getTranslations(value), INTERNAL_DICTIONARIES.en);
  }
});

// Drive the actual provider state and effects without starting a browser or a server.
function mountLanguageProvider() {
  let state;
  return () => {
    const dispatcher = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    const previous = dispatcher.H;
    const effects = [];
    dispatcher.H = {
      useState(initial) {
        state ??= initial();
        return [state, update => { state = update; }];
      },
      useEffect(effect) { effects.push(effect); },
      useCallback(callback) { return callback; },
      useMemo(factory) { return factory(); },
    };
    try {
      const element = LanguageProvider({ children: null });
      effects.forEach(effect => effect());
      return element.props.value;
    } finally {
      dispatcher.H = previous;
    }
  };
}

function storageFixture(saved) {
  const store = new Map();
  if (saved !== undefined) store.set('cempai_lang', saved);
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  // Node supplies its own localStorage since v25. Install the fixture explicitly.
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  globalThis.document = { documentElement: { lang: '' } };
  globalThis.window = { localStorage: storage };
  return store;
}

test('provider updates the document language, persists only public selections, and reloads them', () => {
  const store = storageFixture('es');
  const render = mountLanguageProvider();
  assert.equal(render().language, 'es');
  assert.equal(document.documentElement.lang, 'es');
  for (const denied of ['it', 'de', 'fr', 'pt', '__proto__']) {
    render().setLanguage(denied);
    assert.equal(render().language, 'es');
    assert.equal(store.get('cempai_lang'), 'es');
  }
  render().toggleLanguage();
  assert.equal(render().language, 'en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(store.get('cempai_lang'), 'en');
  assert.equal(mountLanguageProvider()().language, 'en');
  render().toggleLanguage();
  assert.equal(mountLanguageProvider()().language, 'es');
  assert.equal(document.documentElement.lang, 'es');
});

test('missing, unsupported and inaccessible storage use the public default', () => {
  for (const saved of [undefined, '', 'invalid', 'it', 'de', 'fr', 'pt']) {
    const store = storageFixture(saved);
    assert.equal(mountLanguageProvider()().language, 'en');
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(store.get('cempai_lang'), saved);
  }
  globalThis.localStorage.getItem = () => { throw new Error('storage blocked'); };
  globalThis.localStorage.setItem = () => { throw new Error('storage blocked'); };
  const render = mountLanguageProvider();
  assert.equal(render().language, 'en');
  assert.doesNotThrow(() => render().setLanguage('es'));
  assert.equal(render().language, 'es');
  assert.equal(document.documentElement.lang, 'es');
});

test('interface changes leave the saved production language and voice intact', () => {
  storageFixture('es');
  const render = mountLanguageProvider();
  const state = loadWizardState();
  saveWizardState({ ...state, draft: { ...state.draft, contentLanguage: 'es', voice: 'es_voice_1' } });
  render().toggleLanguage();
  assert.equal(render().language, 'en');
  assert.equal(loadWizardState().draft.contentLanguage, 'es');
  assert.equal(loadWizardState().draft.voice, 'es_voice_1');
  for (const disabled of ['it', 'de', 'fr', 'pt']) {
    assert.equal(isProductionLanguage(disabled), false);
    saveWizardState({ ...state, draft: { ...state.draft, contentLanguage: disabled } });
    assert.equal(loadWizardState().draft.contentLanguage, undefined);
  }
});
