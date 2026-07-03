export function toKobo(naira) {
  return Math.round(naira * 100);
}

export function toNaira(kobo) {
  return kobo / 100;
}