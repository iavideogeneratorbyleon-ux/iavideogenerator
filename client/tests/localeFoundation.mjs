import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { LanguageProvider } from '../src/context/LanguageContext.tsx';
import { getTranslations } from '../src/i18n/index.ts';
import { INTERNAL_DICTIONARIES } from '../src/i18n/internal.ts';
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
    let different = 0;
    for (const [path, value] of Object.entries(entries)) {
      assert.deepEqual(placeholders(value), placeholders(english[path]), locale + ' ' + path);
      assert.ok(value.trim().length || !english[path].trim().length, locale + ' ' + path);
      if (value !== english[path]) different++;
    }
    if (locale !== 'en') assert.ok(different > 0, locale + ' should have localized copy');
    console.log(locale + ' keys=' + Object.keys(entries).length + ' values differing from en=' + different);
  }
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
