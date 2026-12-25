/** Replaced by a compile-time literal only in the explicitly offline, single-file edition. */
declare const __PULSEX_LOCAL_EDITION__: boolean;
export const offlineEdition =
  typeof __PULSEX_LOCAL_EDITION__ !== 'undefined' &&
  __PULSEX_LOCAL_EDITION__ === true;
