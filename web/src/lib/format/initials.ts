/** "Léa Martin" → "LM", "Amina K." → "AK", "Omar" → "O". */
export function getInitials(displayName: string, locale?: string): string {
  // First letter or digit of each word, so "K." gives "K".
  const firsts = displayName
    .trim()
    .split(/\s+/)
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0])
    .filter((letter): letter is string => letter !== undefined);

  const picked = firsts.length > 1 ? [firsts[0], firsts[firsts.length - 1]] : firsts;
  return picked.join('').toLocaleUpperCase(locale);
}
