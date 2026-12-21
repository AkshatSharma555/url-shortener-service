import { randomInt } from 'node:crypto';

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateShortCode() {
  return Array.from({ length: 7 }, () => alphabet[randomInt(alphabet.length)]).join('');
}
