import { describe, expect, it } from 'vitest';
import { readUiLocale } from '../../apps/web/src/i18n/locale.js';

describe('initial UI language', () => {
  it.each([
    ['ko-KR','ko'], ['en-GB','en'], ['ja-JP','ja'], ['zh-TW','zh-TW'],
    ['zh-HK','zh-TW'], ['zh-MO','zh-TW'], ['zh-Hant-CN','zh-TW'],
    ['zh-Hans-TW','zh-CN'], ['zh-CN','zh-CN'], ['zh-SG','zh-CN'], ['zh','zh-CN'],
  ])('maps browser language %s to %s', (browser, expected) => {
    expect(readUiLocale('', { languages: [browser] })).toBe(expected);
  });
  it('tries supported languages in browser preference order and falls back to English', () => {
    expect(readUiLocale('', { languages: ['fr-FR', 'ja-JP', 'ko-KR'] })).toBe('ja');
    expect(readUiLocale('', { languages: ['fr-FR'] })).toBe('en');
    expect(readUiLocale('', {})).toBe('en');
  });
  it.each(['ko','en','ja','zh-CN','zh-TW'])('explicit %s URLs override saved and browser preferences without changing the preference', locale => {
    const preferences = { storedLocale: 'ja', languages: ['ko-KR'] };
    expect(readUiLocale('?locale='+locale, preferences)).toBe(locale);
    expect(preferences.storedLocale).toBe('ja');
  });
  it.each(['','?locale=invalid','?locale=KO'])('uses saved selection for absent or invalid URL locale %s', search => {
    expect(readUiLocale(search, { storedLocale: 'zh-TW', languages: ['ko-KR'] })).toBe('zh-TW');
  });
  it('ignores invalid stored preferences', () => {
    expect(readUiLocale('', { storedLocale: 'invalid', languages: ['ko-KR'] })).toBe('ko');
  });
});
