export type Lang = 'ru' | 'en';
export const tr = (l: Lang, ru: string, en: string) => (l === 'ru' ? ru : en);
export const number = (n: number, l: Lang = 'en', digits = 2) =>
  Intl.NumberFormat(l === 'ru' ? 'ru-RU' : 'en-US', {
    maximumFractionDigits: digits,
  }).format(n);
export const compact = (n: number, l: Lang = 'en') =>
  Intl.NumberFormat(l === 'ru' ? 'ru-RU' : 'en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);
export const pct = (n: number) =>
  (n > 0 ? '+' : '') + (Number.isFinite(n) ? n : 0).toFixed(2) + '%';
export const time = (unix: number) =>
  new Date(unix * 1000).toISOString().slice(11, 19);
export const moment = (unix: number, l: Lang = 'en') =>
  new Date(unix * 1000).toLocaleString(l === 'ru' ? 'ru-RU' : 'en-GB', {
    timeZone: 'UTC',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
export const safeGet = (key: string) => {
  try {
    return localStorage.getItem('pulsex:v1:' + key);
  } catch {
    return null;
  }
};
export const safeSet = (key: string, value: string) => {
  try {
    localStorage.setItem('pulsex:v1:' + key, value);
  } catch {
    /* Browser storage is optional. */
  }
};
