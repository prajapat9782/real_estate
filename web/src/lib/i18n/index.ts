import HI from './hi.json';

export type Lang = 'en' | 'hi';
export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

/** Cookie the server reads, so server-rendered pages come out in the right language. */
export const LANG_COOKIE = 'pa.lang';

const DICT: Record<Lang, Record<string, string>> = { en: {}, hi: HI as Record<string, string> };

/**
 * English text is the key. Missing Hindi falls back to English, so nothing ever shows blank.
 * `{name}` placeholders are filled from vars: t('{n} places', { n: 3 }).
 */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  const out = DICT[lang][text] ?? text;
  return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
}

export const makeT = (lang: Lang): T => (text, vars) => translate(lang, text, vars);

export const parseLang = (v: string | undefined | null): Lang => (v === 'hi' ? 'hi' : 'en');
