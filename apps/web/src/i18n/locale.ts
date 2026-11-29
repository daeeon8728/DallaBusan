import { LocaleSchema, type Locale } from '@trip-fit/domain';

export const UI_LOCALE_STORAGE_KEY = 'dallabusan.ui-locale.v1';
type LocalePreferences = { storedLocale?: unknown; languages?: readonly string[] };

function browserPreferences(): LocalePreferences {
  let storedLocale: unknown;
  try { storedLocale = window.localStorage.getItem(UI_LOCALE_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
  const languages = typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  return { storedLocale, languages };
}

function matchBrowserLanguage(language: string): Locale | undefined {
  const parts = language.trim().toLowerCase().replaceAll('_', '-').split('-');
  const base = parts[0];
  if (base === 'ko' || base === 'ja' || base === 'en') return base;
  if (base !== 'zh') return undefined;
  if (parts.includes('hant')) return 'zh-TW';
  if (parts.includes('hans')) return 'zh-CN';
  return parts.some(part => ['tw', 'hk', 'mo'].includes(part)) ? 'zh-TW' : 'zh-CN';
}

export function readUiLocale(search: string, preferences: LocalePreferences = browserPreferences()): Locale {
  const explicit = LocaleSchema.safeParse(new URLSearchParams(search).get('locale'));
  if (explicit.success) return explicit.data;
  const saved = LocaleSchema.safeParse(preferences.storedLocale);
  if (saved.success) return saved.data;
  for (const language of preferences.languages ?? []) {
    const matched = matchBrowserLanguage(language);
    if (matched) return matched;
  }
  return 'en';
}

export function rememberUiLocale(locale: Locale): boolean {
  try {
    window.localStorage.setItem(UI_LOCALE_STORAGE_KEY, locale);
    return true;
  } catch {
    return false;
  }
}
