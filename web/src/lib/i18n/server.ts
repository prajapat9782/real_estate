import { cookies } from 'next/headers';
import { LANG_COOKIE, makeT, parseLang } from '.';

export async function getLang() {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}

/** Translator for server components. */
export async function getT() {
  return makeT(await getLang());
}
